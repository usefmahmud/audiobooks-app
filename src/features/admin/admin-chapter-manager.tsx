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
import { formatDuration } from '@/libs/domain/format'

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
    <section className="admin-card admin-card--pad" aria-labelledby={`chapters-heading-${bookId}`}>
      <div className="admin-section-head">
        <div>
          <h3 id={`chapters-heading-${bookId}`}>الفصول</h3>
          <p className="admin-sub">
            ارفع ملفات صوت متعددة، واسحب الفصول أو استخدم الأسهم لإعادة الترتيب.
          </p>
        </div>
        <span className="admin-count">{chapters.length} فصل</span>
      </div>

      {listError && (
        <div className="admin-alert admin-alert--error" role="alert">
          <span>{listError}</span>
          <button type="button" className="admin-link-btn" onClick={() => setListError('')}>
            إخفاء
          </button>
        </div>
      )}
      {notice && (
        <p className="admin-alert admin-alert--success" role="status">
          {notice}
        </p>
      )}
      {chaptersQuery.isError && (
        <div className="admin-alert admin-alert--error" role="alert">
          <span>تعذر تحميل الفصول: {errorMessage(chaptersQuery.error)}</span>
          <button
            type="button"
            className="admin-link-btn"
            onClick={() => void chaptersQuery.refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      <div
        className={`admin-dropzone${dragOver ? ' is-dragover' : ''}`}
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
        <span className="admin-dropzone-icon" aria-hidden="true">
          <Upload size={20} />
        </span>
        <div>
          <p className="admin-dropzone-title">اسحب ملفات الصوت هنا</p>
          <p className="admin-sub">mp3 · m4a · m4b · wav · ogg · aac · flac</p>
        </div>
        <label htmlFor={fileInputId} className="admin-btn admin-btn--secondary admin-btn--sm">
          <FileAudio size={14} aria-hidden="true" />
          اختيار ملفات
        </label>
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
        <p className="admin-alert admin-alert--success" role="status">
          {uploadNotice}
        </p>
      )}

      {queue.length > 0 && (
        <div className="admin-upload-block">
          <div className="admin-upload-head">
            <strong>ملفات في الانتظار ({queue.length})</strong>
            <div className="admin-actions">
              {queuedCount > 0 && (
                <button
                  type="button"
                  className="admin-btn admin-btn--primary admin-btn--sm"
                  disabled={uploading}
                  onClick={() => {
                    const targets = queue.filter((item) => item.status === 'queued')
                    void runUpload(targets)
                  }}
                >
                  {uploading ? (
                    <LoaderCircle size={14} className="admin-spin" aria-hidden="true" />
                  ) : (
                    <Upload size={14} aria-hidden="true" />
                  )}
                  {uploading ? 'جارٍ الرفع…' : `ابدأ الرفع (${queuedCount})`}
                </button>
              )}
              {!uploading && (
                <button
                  type="button"
                  className="admin-btn admin-btn--ghost admin-btn--sm"
                  onClick={() =>
                    setQueue((previous) => previous.filter((item) => item.status !== 'queued'))
                  }
                >
                  إلغاء المنتظر
                </button>
              )}
            </div>
          </div>
          <ul className="admin-upload-list">
            {queue.map((item) => (
              <li key={item.id} className="admin-upload-item">
                <FileAudio size={15} aria-hidden="true" />
                <div className="admin-upload-item__body">
                  <div className="admin-upload-item__top">
                    <span className="admin-upload-item__name" title={item.file.name}>
                      {item.title}
                    </span>
                    <span
                      className={`admin-badge${
                        item.status === 'error' ? ' admin-badge--error' : ' admin-badge--muted'
                      }`}
                    >
                      {STATUS_LABEL[item.status]}
                    </span>
                  </div>
                  {item.status === 'uploading' && (
                    <div
                      className="admin-progress"
                      role="progressbar"
                      aria-label={`جارٍ رفع ${item.title}`}
                    >
                      <span />
                    </div>
                  )}
                  <span className="admin-upload-item__meta">
                    {item.durationSec != null
                      ? `المدة: ${formatDuration(item.durationSec)}`
                      : item.file.name}
                  </span>
                  {item.status === 'error' && (
                    <span className="admin-upload-item__error" role="alert">
                      {item.error || 'فشل رفع الملف.'}
                    </span>
                  )}
                </div>
                {item.status === 'error' && (
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary admin-btn--sm"
                    disabled={uploading}
                    onClick={() => {
                      const retry: UploadItem = { ...item, status: 'queued', error: undefined }
                      setItem(item.id, { status: 'queued', error: undefined })
                      void runUpload([retry])
                    }}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    إعادة المحاولة
                  </button>
                )}
                {item.status === 'queued' && !uploading && (
                  <button
                    type="button"
                    className="admin-icon-btn"
                    aria-label={`إزالة ${item.title} من قائمة الانتظار`}
                    onClick={() =>
                      setQueue((previous) => previous.filter((entry) => entry.id !== item.id))
                    }
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {chaptersQuery.isPending ? (
        <div className="admin-empty">جارٍ تحميل الفصول…</div>
      ) : chapters.length === 0 && !chaptersQuery.isError ? (
        <div className="admin-empty">لسه مفيش فصول لهذا الكتاب. ارفع ملفات الصوت من فوق.</div>
      ) : chapters.length > 0 ? (
        <ol className="admin-chapters" aria-label="فصول الكتاب بالترتيب">
          {chapters.map((chapter, index) => {
            const isEditing = editingId === chapter.id
            const isDropTarget = dropTargetId === chapter.id && draggingId !== chapter.id
            return (
              <li
                key={chapter.id}
                className={`admin-chapter${draggingId === chapter.id ? ' is-dragging' : ''}${
                  isDropTarget ? ' is-drop-target' : ''
                }`}
                draggable={!isEditing && !busy}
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
                <span className="admin-chapter__handle" aria-hidden="true" title="اسحب لإعادة الترتيب">
                  <GripVertical size={16} />
                </span>
                <span className="admin-chapter__num" aria-hidden="true">
                  {index + 1}
                </span>

                {isEditing ? (
                  <form
                    className="admin-chapter__edit"
                    onSubmit={(event) => {
                      event.preventDefault()
                      void saveRename(chapter)
                    }}
                  >
                    <label className="sr-only" htmlFor={`chapter-title-${chapter.id}`}>
                      اسم الفصل
                    </label>
                    <input
                      id={`chapter-title-${chapter.id}`}
                      className="admin-input"
                      value={editingTitle}
                      onChange={(event) => setEditingTitle(event.target.value)}
                      autoFocus
                      maxLength={200}
                    />
                    <button
                      type="submit"
                      className="admin-icon-btn"
                      aria-label="حفظ الاسم"
                      disabled={!editingTitle.trim() || renaming}
                    >
                      {renaming ? (
                        <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
                      ) : (
                        <Check size={16} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      aria-label="إلغاء التعديل"
                      onClick={() => setEditingId(null)}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <span className="admin-chapter__title" dir="auto">
                    {chapter.title}
                  </span>
                )}

                <span className="admin-chapter__meta">
                  <Clock size={13} aria-hidden="true" />
                  {chapter.duration_sec != null
                    ? formatDuration(chapter.duration_sec)
                    : 'مدة غير معروفة'}
                </span>

                <div className="admin-chapter__actions">
                  <button
                    type="button"
                    className="admin-icon-btn"
                    aria-label={`تحريك ${chapter.title} لأعلى`}
                    title="تحريك لأعلى"
                    disabled={index === 0 || busy || isEditing}
                    onClick={() => moveByStep(index, -1)}
                  >
                    <ArrowUp size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn"
                    aria-label={`تحريك ${chapter.title} لأسفل`}
                    title="تحريك لأسفل"
                    disabled={index === chapters.length - 1 || busy || isEditing}
                    onClick={() => moveByStep(index, 1)}
                  >
                    <ArrowDown size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn"
                    aria-label={`تعديل اسم ${chapter.title}`}
                    title="تعديل الاسم"
                    disabled={busy || isEditing}
                    onClick={() => {
                      setEditingId(chapter.id)
                      setEditingTitle(chapter.title)
                    }}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn admin-icon-btn--danger"
                    aria-label={`حذف ${chapter.title}`}
                    title="حذف الفصل"
                    disabled={busy || deletingId === chapter.id}
                    onClick={() => void handleDelete(chapter)}
                  >
                    {deletingId === chapter.id ? (
                      <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 size={15} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </li>
            )
          })}
        </ol>
      ) : null}
    </section>
  )
}
