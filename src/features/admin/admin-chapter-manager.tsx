import { useId, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  FileAudio,
  GripVertical,
  LoaderCircle,
  Pencil,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  createChapter,
  deleteChapter,
  fetchAdminChapters,
  saveChapterOrder,
  updateChapterTitle,
  type AdminChapter,
} from '@/features/admin/admin-api'
import { readAudioDuration, removeAudioFile, uploadChapterAudio } from '@/features/admin/admin-media'
import {
  errorMessage,
  isAudioFile,
  moveItemById,
  moveItemByStep,
  nextChapterPosition,
  sortByPosition,
  titleFromFilename,
  withSequentialPositions,
} from '@/features/admin/admin-utils'
import { formatDuration } from '@/utils/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/utils/cn'

type UploadStatus = 'queued' | 'reading' | 'uploading' | 'error'

type UploadItem = {
  id: string
  file: File
  title: string
  durationSec: number | null
  /** Set once the audio object is in storage, so retries after a DB error don't re-upload. */
  audioPath: string | null
  status: UploadStatus
  error?: string
}

const STATUS_LABEL: Record<UploadStatus, string> = {
  queued: 'في الانتظار',
  reading: 'قراءة المدة…',
  uploading: 'جارٍ الرفع',
  error: 'فشل',
}

function uploadId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

const alertErrorClass =
  'flex items-center justify-between gap-2.5 rounded-[var(--radius-sm)] bg-red-500/15 px-2.5 py-2 text-xs leading-normal text-[light-dark(#9f1c14,#ffb4b4)]'

const alertSuccessClass =
  'rounded-[var(--radius-sm)] bg-primary/15 px-2.5 py-2 text-xs leading-normal text-foreground'

const linkBtnClass = 'whitespace-nowrap text-[11.5px] font-semibold underline underline-offset-[3px]'

const iconBtnClass = 'size-11 text-muted-foreground hover:text-foreground'

export function ChapterManager({ bookId }: { bookId: string }) {
  const queryClient = useQueryClient()
  const chaptersKey = ['admin', 'chapters', bookId] as const
  const fileInputId = useId()

  const chaptersQuery = useQuery({
    queryKey: chaptersKey,
    queryFn: () => fetchAdminChapters(bookId),
  })
  const chapters = sortByPosition(chaptersQuery.data ?? [])

  const [queue, setQueue] = useState<UploadItem[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadNotice, setUploadNotice] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [listError, setListError] = useState('')
  const [notice, setNotice] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)

  const uploadingRef = useRef(false)
  const dragOverDepth = useRef(0)

  const queuedCount = queue.filter((item) => item.status === 'queued').length
  const busy = uploading || reordering

  function setItem(id: string, patch: Partial<UploadItem>) {
    setQueue((previous) => previous.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  function addFiles(files: File[] | FileList) {
    const all = Array.from(files)
    if (all.length === 0) return
    const audio = all.filter(isAudioFile)
    setUploadNotice('')
    setListError('')
    if (audio.length < all.length) {
      setListError(`اتجاهلنا ${all.length - audio.length} ملف لأنها مش ملفات صوت.`)
    }
    if (audio.length === 0) return
    setQueue((previous) => [
      ...previous,
      ...audio.map((file) => ({
        id: uploadId(),
        file,
        title: titleFromFilename(file.name),
        durationSec: null,
        audioPath: null,
        status: 'queued' as const,
      })),
    ])
  }

  async function runUpload(targets: UploadItem[]) {
    if (targets.length === 0 || uploadingRef.current) return
    uploadingRef.current = true
    setUploading(true)
    setUploadNotice('')
    setListError('')
    let succeeded = 0
    try {
      for (const target of targets) {
        try {
          let duration = target.durationSec
          if (duration == null) {
            setItem(target.id, { status: 'reading', error: undefined })
            duration = await readAudioDuration(target.file)
            setItem(target.id, { durationSec: duration })
          }

          let audioPath = target.audioPath
          if (!audioPath) {
            setItem(target.id, { status: 'uploading', error: undefined })
            audioPath = await uploadChapterAudio(bookId, target.file)
            setItem(target.id, { audioPath })
          } else {
            setItem(target.id, { status: 'uploading', error: undefined })
          }

          let existing = queryClient.getQueryData<AdminChapter[]>(chaptersKey)
          if (!existing) {
            existing = await fetchAdminChapters(bookId)
            queryClient.setQueryData<AdminChapter[]>(chaptersKey, existing)
          }

          const created = await createChapter({
            book_id: bookId,
            title: target.title.trim() || titleFromFilename(target.file.name),
            position: nextChapterPosition(existing),
            audio_path: audioPath,
            duration_sec: duration,
          })
          queryClient.setQueryData<AdminChapter[]>(chaptersKey, (old) =>
            sortByPosition([...(old ?? []), created]),
          )
          succeeded += 1
          setQueue((previous) => previous.filter((item) => item.id !== target.id))
          void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
        } catch (err) {
          setItem(target.id, { status: 'error', error: errorMessage(err, 'فشل رفع الفصل.') })
        }
      }
    } finally {
      uploadingRef.current = false
      setUploading(false)
      if (succeeded > 0) {
        setUploadNotice(`تم رفع ${succeeded} من الملفات بنجاح.`)
        void queryClient.invalidateQueries({ queryKey: chaptersKey })
      }
    }
  }

  async function persistOrder(next: AdminChapter[]) {
    const normalized = withSequentialPositions(next)
    const previous = chapters
    queryClient.setQueryData<AdminChapter[]>(chaptersKey, normalized)
    setReordering(true)
    setListError('')
    setNotice('')
    try {
      await saveChapterOrder(
        bookId,
        normalized.map((chapter) => chapter.id),
      )
    } catch (err) {
      queryClient.setQueryData<AdminChapter[]>(chaptersKey, previous)
      setListError(errorMessage(err, 'تعذر حفظ ترتيب الفصول.'))
    } finally {
      setReordering(false)
    }
  }

  function moveByStep(index: number, direction: -1 | 1) {
    const next = moveItemByStep(chapters, index, direction)
    if (next !== chapters) void persistOrder(next)
  }

  function dropOn(targetId: string) {
    const sourceId = draggingId
    setDraggingId(null)
    setDropTargetId(null)
    dragOverDepth.current = 0
    if (!sourceId || sourceId === targetId) return
    const next = moveItemById(chapters, sourceId, targetId)
    if (next !== chapters) void persistOrder(next)
  }

  async function saveRename(chapter: AdminChapter) {
    const title = editingTitle.trim()
    if (!title || title === chapter.title) {
      setEditingId(null)
      return
    }
    setRenaming(true)
    setListError('')
    setNotice('')
    try {
      const updated = await updateChapterTitle(chapter.id, title)
      queryClient.setQueryData<AdminChapter[]>(chaptersKey, (old) =>
        (old ?? []).map((item) => (item.id === chapter.id ? { ...item, ...updated } : item)),
      )
      setEditingId(null)
    } catch (err) {
      setListError(errorMessage(err, 'تعذر تعديل اسم الفصل.'))
    } finally {
      setRenaming(false)
    }
  }

  async function handleDelete(chapter: AdminChapter) {
    if (!window.confirm(`حذف الفصل «${chapter.title}»؟ مش هينفع نرجّعه.`)) return
    setDeletingId(chapter.id)
    setListError('')
    setNotice('')
    try {
      await deleteChapter(chapter.id)
      const remaining = withSequentialPositions(chapters.filter((item) => item.id !== chapter.id))
      queryClient.setQueryData<AdminChapter[]>(chaptersKey, remaining)
      void removeAudioFile(chapter.audio_path)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
      if (remaining.length > 0) {
        try {
          await saveChapterOrder(
            bookId,
            remaining.map((item) => item.id),
          )
        } catch (err) {
          setListError(errorMessage(err, 'اتحذف الفصل بس تعذر حفظ ترتيب الباقي.'))
        }
      }
    } catch (err) {
      setListError(errorMessage(err, 'تعذر حذف الفصل.'))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Card
      role="region"
      aria-labelledby={`chapters-heading-${bookId}`}
      className="rounded-[var(--radius-md)] p-3.5 shadow-none"
    >
      <div className="mb-2.5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id={`chapters-heading-${bookId}`} className="text-sm leading-tight font-bold">
            الفصول
          </h3>
          <p className="mt-0.5 text-xs leading-normal text-muted-foreground">
            ارفع ملفات صوت متعددة، واسحب الفصول أو استخدم الأسهم لإعادة الترتيب.
          </p>
        </div>
        <span className="text-[11.5px] whitespace-nowrap text-muted-foreground">
          {chapters.length} فصل
        </span>
      </div>

      <div className="flex flex-col gap-2.5">
        {listError && (
          <div className={alertErrorClass} role="alert">
            <span>{listError}</span>
            <button type="button" className={linkBtnClass} onClick={() => setListError('')}>
              إخفاء
            </button>
          </div>
        )}
        {notice && (
          <p className={alertSuccessClass} role="status">
            {notice}
          </p>
        )}
        {chaptersQuery.isError && (
          <div className={alertErrorClass} role="alert">
            <span>تعذر تحميل الفصول: {errorMessage(chaptersQuery.error)}</span>
            <button
              type="button"
              className={linkBtnClass}
              onClick={() => void chaptersQuery.refetch()}
            >
              إعادة المحاولة
            </button>
          </div>
        )}
      </div>

      <div
        className={cn(
          'mb-2.5 mt-2.5 flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-dashed border-border bg-background px-3.5 py-3 transition-colors',
          dragOver && 'border-primary bg-primary/10',
        )}
        onDragEnter={(event) => {
          event.preventDefault()
          dragOverDepth.current += 1
          setDragOver(true)
        }}
        onDragOver={(event) => {
          event.preventDefault()
          event.dataTransfer.dropEffect = 'copy'
        }}
        onDragLeave={() => {
          dragOverDepth.current = Math.max(0, dragOverDepth.current - 1)
          if (dragOverDepth.current === 0) setDragOver(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          dragOverDepth.current = 0
          setDragOver(false)
          if (event.dataTransfer.files.length > 0) addFiles(event.dataTransfer.files)
        }}
      >
        <span
          className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-accent-text"
          aria-hidden="true"
        >
          <Upload size={20} />
        </span>
        <div>
          <p className="m-0 text-[12.5px] font-semibold">اسحب ملفات الصوت هنا</p>
          <p className="m-0 mt-0.5 text-xs leading-normal text-muted-foreground">
            mp3 · m4a · m4b · wav · ogg · aac · flac
          </p>
        </div>
        <Button
          asChild
          variant="secondary"
          size="sm"
          className="ms-auto h-11 cursor-pointer gap-1.5 px-3 text-xs max-[760px]:ms-0"
        >
          <label htmlFor={fileInputId}>
            <FileAudio size={14} aria-hidden="true" />
            اختيار ملفات
          </label>
        </Button>
        <input
          id={fileInputId}
          className="sr-only"
          type="file"
          multiple
          accept="audio/*,.mp3,.m4a,.m4b,.wav,.ogg,.oga,.aac,.flac,.opus,.webm,.mp4"
          onChange={(event) => {
            const files = event.target.files
            if (files) addFiles(files)
            event.target.value = ''
          }}
        />
      </div>

      {uploadNotice && (
        <p className={cn(alertSuccessClass, 'mb-2.5')} role="status">
          {uploadNotice}
        </p>
      )}

      {queue.length > 0 && (
        <div className="mb-2.5 rounded-[var(--radius-md)] border border-border bg-background p-2.5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <strong className="text-xs">ملفات في الانتظار ({queue.length})</strong>
            <div className="flex flex-wrap items-center gap-1.5">
              {queuedCount > 0 && (
                <Button
                  type="button"
                  size="sm"
                  className="h-11 gap-1.5 px-3 text-xs"
                  disabled={uploading}
                  onClick={() => {
                    const targets = queue.filter((item) => item.status === 'queued')
                    void runUpload(targets)
                  }}
                >
                  {uploading ? (
                    <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload size={14} aria-hidden="true" />
                  )}
                  {uploading ? 'جارٍ الرفع…' : `ابدأ الرفع (${queuedCount})`}
                </Button>
              )}
              {!uploading && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-11 px-3 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() =>
                    setQueue((previous) => previous.filter((item) => item.status !== 'queued'))
                  }
                >
                  إلغاء المنتظر
                </Button>
              )}
            </div>
          </div>
          <ul className="m-0 flex max-h-[260px] list-none flex-col gap-1.5 overflow-y-auto p-0">
            {queue.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-border/65 bg-card px-2 py-1.5"
              >
                <FileAudio size={15} aria-hidden="true" className="shrink-0 text-muted-foreground" />
                <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-xs font-semibold" title={item.file.name}>
                      {item.title}
                    </span>
                    <Badge
                      variant="secondary"
                      className={cn(
                        item.status === 'error'
                          ? 'bg-red-500/15 text-[light-dark(#b42318,#ff8f8f)]'
                          : 'bg-muted-foreground/15 text-muted-foreground',
                      )}
                    >
                      {STATUS_LABEL[item.status]}
                    </Badge>
                  </div>
                  {item.status === 'uploading' && (
                    <div
                      className="my-0.5 h-1 overflow-hidden rounded-full bg-primary/15"
                      role="progressbar"
                      aria-label={`جارٍ رفع ${item.title}`}
                    >
                      <span className="block h-full w-[35%] animate-pulse rounded-[inherit] bg-primary" />
                    </div>
                  )}
                  <span className="truncate text-[10.5px] text-muted-foreground">
                    {item.durationSec != null
                      ? `المدة: ${formatDuration(item.durationSec)}`
                      : item.file.name}
                  </span>
                  {item.status === 'error' && (
                    <span
                      className="text-[11px] leading-[1.4] text-[light-dark(#b42318,#ff8f8f)]"
                      role="alert"
                    >
                      {item.error || 'فشل رفع الملف.'}
                    </span>
                  )}
                </div>
                {item.status === 'error' && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-11 shrink-0 gap-1.5 px-3 text-xs"
                    disabled={uploading}
                    onClick={() => {
                      const retry: UploadItem = { ...item, status: 'queued', error: undefined }
                      setItem(item.id, { status: 'queued', error: undefined })
                      void runUpload([retry])
                    }}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    إعادة المحاولة
                  </Button>
                )}
                {item.status === 'queued' && !uploading && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={iconBtnClass}
                    aria-label={`إزالة ${item.title} من قائمة الانتظار`}
                    onClick={() =>
                      setQueue((previous) => previous.filter((entry) => entry.id !== item.id))
                    }
                  >
                    <X size={14} aria-hidden="true" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {chaptersQuery.isPending ? (
        <div className="rounded-[var(--radius-md)] border border-dashed border-border bg-card/55 px-3.5 py-5 text-center text-[12.5px] text-muted-foreground">
          جارٍ تحميل الفصول…
        </div>
      ) : chapters.length === 0 && !chaptersQuery.isError ? (
        <div className="rounded-[var(--radius-md)] border border-dashed border-border bg-card/55 px-3.5 py-5 text-center text-[12.5px] text-muted-foreground">
          لسه مفيش فصول لهذا الكتاب. ارفع ملفات الصوت من فوق.
        </div>
      ) : chapters.length > 0 ? (
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="فصول الكتاب بالترتيب">
          {chapters.map((chapter, index) => {
            const isEditing = editingId === chapter.id
            const isDropTarget = dropTargetId === chapter.id && draggingId !== chapter.id
            const draggable = !isEditing && !busy
            return (
              <li
                key={chapter.id}
                className={cn(
                  'flex flex-wrap items-center gap-2 rounded-[var(--radius-sm)] border border-border bg-background px-2 py-1.5 transition-[border-color,opacity,background-color]',
                  draggingId === chapter.id && 'opacity-50',
                  isDropTarget && 'border-primary bg-primary/10',
                )}
                draggable={draggable}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = 'move'
                  event.dataTransfer.setData('text/plain', chapter.id)
                  setDraggingId(chapter.id)
                }}
                onDragEnd={() => {
                  setDraggingId(null)
                  setDropTargetId(null)
                }}
                onDragOver={(event) => {
                  if (!draggingId || draggingId === chapter.id) return
                  event.preventDefault()
                  event.dataTransfer.dropEffect = 'move'
                  if (dropTargetId !== chapter.id) setDropTargetId(chapter.id)
                }}
                onDragLeave={() => {
                  if (dropTargetId === chapter.id) setDropTargetId(null)
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  dropOn(chapter.id)
                }}
              >
                <span
                  className={cn(
                    'inline-grid h-11 w-6 shrink-0 place-items-center text-muted-foreground',
                    draggable ? 'cursor-grab' : 'cursor-default opacity-40',
                  )}
                  aria-hidden="true"
                  title="اسحب لإعادة الترتيب"
                >
                  <GripVertical size={16} />
                </span>
                <span
                  className="inline-grid size-[22px] shrink-0 place-items-center rounded-[7px] bg-card text-[10.5px] font-semibold text-muted-foreground"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>

                {isEditing ? (
                  <form
                    className="flex min-w-0 flex-1 basis-[140px] items-center gap-1"
                    onSubmit={(event) => {
                      event.preventDefault()
                      void saveRename(chapter)
                    }}
                  >
                    <label className="sr-only" htmlFor={`chapter-title-${chapter.id}`}>
                      اسم الفصل
                    </label>
                    <Input
                      id={`chapter-title-${chapter.id}`}
                      className="h-11 py-1 text-[12.5px]"
                      value={editingTitle}
                      onChange={(event) => setEditingTitle(event.target.value)}
                      autoFocus
                      maxLength={200}
                    />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="icon"
                      className={iconBtnClass}
                      aria-label="حفظ الاسم"
                      disabled={!editingTitle.trim() || renaming}
                    >
                      {renaming ? (
                        <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Check size={16} aria-hidden="true" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className={iconBtnClass}
                      aria-label="إلغاء التعديل"
                      onClick={() => setEditingId(null)}
                    >
                      <X size={16} aria-hidden="true" />
                    </Button>
                  </form>
                ) : (
                  <span
                    className="min-w-0 flex-1 basis-[140px] truncate text-[12.5px] font-medium"
                    dir="auto"
                  >
                    {chapter.title}
                  </span>
                )}

                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] whitespace-nowrap text-muted-foreground">
                  <Clock size={13} aria-hidden="true" />
                  {chapter.duration_sec != null
                    ? formatDuration(chapter.duration_sec)
                    : 'مدة غير معروفة'}
                </span>

                <div className="ms-auto flex shrink-0 items-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={iconBtnClass}
                    aria-label={`تحريك ${chapter.title} لأعلى`}
                    title="تحريك لأعلى"
                    disabled={index === 0 || busy || isEditing}
                    onClick={() => moveByStep(index, -1)}
                  >
                    <ArrowUp size={15} aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={iconBtnClass}
                    aria-label={`تحريك ${chapter.title} لأسفل`}
                    title="تحريك لأسفل"
                    disabled={index === chapters.length - 1 || busy || isEditing}
                    onClick={() => moveByStep(index, 1)}
                  >
                    <ArrowDown size={15} aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={iconBtnClass}
                    aria-label={`تعديل اسم ${chapter.title}`}
                    title="تعديل الاسم"
                    disabled={busy || isEditing}
                    onClick={() => {
                      setEditingId(chapter.id)
                      setEditingTitle(chapter.title)
                    }}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(iconBtnClass, 'hover:bg-red-500/15 hover:text-red-400')}
                    aria-label={`حذف ${chapter.title}`}
                    title="حذف الفصل"
                    disabled={busy || deletingId === chapter.id}
                    onClick={() => void handleDelete(chapter)}
                  >
                    {deletingId === chapter.id ? (
                      <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 size={15} aria-hidden="true" />
                    )}
                  </Button>
                </div>
              </li>
            )
          })}
        </ol>
      ) : null}
    </Card>
  )
}
