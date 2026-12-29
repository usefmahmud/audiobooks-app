import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Eye,
  EyeOff,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import {
  deleteAlbum,
  fetchAdminAlbums,
  setAlbumStatus,
  type AdminAlbumListItem,
} from '@/features/admin/admin-api'
import { errorMessage } from '@/features/admin/admin-utils'
import { CoverArt } from '@/components'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

const ALERT_ERROR =
  'flex items-center justify-between gap-2.5 rounded-[var(--radius-sm)] bg-red-500/15 px-2.5 py-2 text-xs leading-normal text-red-200 [[data-theme=light]_&]:text-[#9f1c14]'
const LINK_BTN =
  'cursor-pointer whitespace-nowrap border-0 bg-transparent p-0 text-[11.5px] font-semibold text-current underline underline-offset-[3px]'
const EMPTY =
  'rounded-[var(--radius-md)] border border-dashed border-border bg-card/55 px-3.5 py-[22px] text-center text-[12.5px] text-muted-foreground'
const TABLE =
  'w-full border-collapse text-[12.5px] [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover]:bg-foreground/[0.03]'
const TH =
  'whitespace-nowrap border-b border-border bg-foreground/5 px-3 py-2 text-start text-[11px] font-semibold text-muted-foreground'
const TD = 'border-b border-border/70 px-3 py-2 align-middle'
const ICON_BTN =
  'size-[30px] rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface-raised hover:text-foreground [&_svg]:size-[15px]'
const ICON_BTN_DANGER =
  'size-[30px] rounded-[var(--radius-sm)] text-muted-foreground hover:bg-red-500/15 hover:text-[#ff8f8f] [[data-theme=light]_&]:hover:text-[#b42318] [&_svg]:size-[15px]'
const TITLE_LINK =
  'text-[12.5px] font-semibold leading-[1.45] text-foreground hover:text-accent-text'

export function AdminAlbumsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [actionError, setActionError] = useState('')

  const albumsQuery = useQuery({
    queryKey: ['admin', 'albums'],
    queryFn: fetchAdminAlbums,
  })
  const allAlbums = useMemo(() => albumsQuery.data ?? [], [albumsQuery.data])
  const albums = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return allAlbums
    return allAlbums.filter(
      (album) =>
        album.title.toLowerCase().includes(needle) || album.slug.toLowerCase().includes(needle),
    )
  }, [allAlbums, search])

  function invalidateLists() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'albums'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
  }

  const statusMutation = useMutation({
    mutationFn: (album: AdminAlbumListItem) =>
      setAlbumStatus(
        album.id,
        album.status === 'published' ? 'draft' : 'published',
        album.published_at,
      ),
    onSuccess: (_data, album) => {
      setActionError('')
      invalidateLists()
      void queryClient.invalidateQueries({ queryKey: ['admin', 'album', album.id] })
    },
    onError: (err) => setActionError(errorMessage(err, 'تعذر تغيير حالة الألبوم.')),
  })

  const deleteMutation = useMutation({
    mutationFn: (album: AdminAlbumListItem) => deleteAlbum(album.id),
    onSuccess: (_data, album) => {
      setActionError('')
      invalidateLists()
      queryClient.removeQueries({ queryKey: ['admin', 'album', album.id] })
    },
    onError: (err) => setActionError(errorMessage(err, 'تعذر حذف الألبوم.')),
  })

  function onDelete(album: AdminAlbumListItem) {
    if (!window.confirm(`حذف ألبوم «${album.title}»؟ الكتب نفسها مش هتتحذف.`)) return
    setActionError('')
    deleteMutation.mutate(album)
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3 max-[760px]:flex-col max-[760px]:items-start max-[760px]:gap-1.5">
        <div>
          <h2 className="m-0 font-display text-[clamp(20px,2.2vw,24px)] font-bold leading-[1.3]">
            الألبومات
          </h2>
          <p className="mt-0.5 text-xs leading-normal text-muted-foreground">
            ألبومات تجمع كتب بالترتيب اللي يناسبك.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button asChild size="sm">
            <Link to="/admin/albums/new">
              <Plus size={15} aria-hidden="true" />
              ألبوم جديد
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex min-w-0 flex-[1_1_220px] items-center max-[760px]:basis-full">
          <Search
            size={15}
            className="pointer-events-none absolute start-2.5 text-muted-foreground"
            aria-hidden="true"
          />
          <label className="sr-only" htmlFor="admin-albums-search">
            ابحث في الألبومات
          </label>
          <Input
            id="admin-albums-search"
            type="search"
            className="h-9 rounded-[var(--radius-sm)] bg-background ps-8 text-[12.5px]"
            placeholder="ابحث بالعنوان أو المعرّف…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <span className="ms-auto whitespace-nowrap text-[11.5px] text-muted-foreground max-[760px]:ms-0">
          {albums.length} من {allAlbums.length}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-[30px] gap-[5px] px-2.5 text-[11.5px] text-muted-foreground"
          onClick={() => void albumsQuery.refetch()}
          disabled={albumsQuery.isFetching}
        >
          <RefreshCw
            size={13}
            className={albumsQuery.isFetching ? 'animate-spin' : undefined}
            aria-hidden="true"
          />
          تحديث
        </Button>
      </div>

      {actionError && (
        <div className={ALERT_ERROR} role="alert">
          <span className="inline-flex items-start gap-1.5">
            <AlertTriangle size={15} aria-hidden="true" /> {actionError}
          </span>
          <button type="button" className={LINK_BTN} onClick={() => setActionError('')}>
            إخفاء
          </button>
        </div>
      )}

      {albumsQuery.isPending ? (
        <div className={EMPTY}>جارٍ تحميل الألبومات…</div>
      ) : albumsQuery.isError ? (
        <div className={ALERT_ERROR} role="alert">
          <span className="inline-flex items-start gap-1.5">
            تعذر تحميل الألبومات: {errorMessage(albumsQuery.error)}
          </span>
          <button
            type="button"
            className={LINK_BTN}
            onClick={() => void albumsQuery.refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      ) : albums.length === 0 ? (
        <Card className="rounded-[var(--radius-md)] border-dashed bg-card/55 px-3.5 py-[22px] text-center text-[12.5px] text-muted-foreground shadow-none">
          {allAlbums.length === 0
            ? 'لسه مفيش ألبومات. ابدأ بإنشاء أول ألبوم.'
            : 'مفيش نتايج مطابقة للبحث.'}
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-border bg-card">
          <table className={TABLE}>
            <caption className="sr-only">ألبومات المكتبة</caption>
            <thead>
              <tr>
                <th scope="col" className={TH}>الألبوم</th>
                <th scope="col" className={TH}>الكتب</th>
                <th scope="col" className={TH}>الحالة</th>
                <th scope="col" className={TH}>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {albums.map((album) => {
                const isPublished = album.status === 'published'
                const toggling =
                  statusMutation.isPending && statusMutation.variables?.id === album.id
                const deleting =
                  deleteMutation.isPending && deleteMutation.variables?.id === album.id
                return (
                  <tr key={album.id}>
                    <td className={TD}>
                      <div className="flex min-w-[190px] items-center gap-2.5">
                        <CoverArt
                          title={album.title}
                          coverPath={album.cover_path}
                          className="w-[34px] shrink-0 gap-0 rounded-[6px] p-0 text-[0px] [&_svg]:size-[14px]"
                        />
                        <div className="flex min-w-0 flex-col gap-px">
                          <Link
                            to="/admin/albums/$albumId"
                            params={{ albumId: album.id }}
                            className={TITLE_LINK}
                          >
                            {album.title}
                          </Link>
                          <span
                            className="text-[10.5px] text-muted-foreground"
                            dir="auto"
                          >
                            {album.slug}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className={TD}>{album.album_books?.length ?? 0}</td>
                    <td className={TD}>
                      <Badge
                        variant={isPublished ? 'accent' : 'secondary'}
                        className={
                          isPublished
                            ? undefined
                            : 'border-transparent bg-muted-foreground/15 text-muted-foreground'
                        }
                      >
                        {isPublished ? 'منشور' : 'مسودة'}
                      </Badge>
                    </td>
                    <td className={TD}>
                      <div className="flex items-center justify-end gap-0.5">
                        <Button asChild variant="ghost" size="icon" className={ICON_BTN}>
                          <Link
                            to="/admin/albums/$albumId"
                            params={{ albumId: album.id }}
                            aria-label={`تعديل ${album.title}`}
                            title="تعديل"
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={ICON_BTN}
                          aria-label={
                            isPublished ? `إرجاع ${album.title} لمسودة` : `نشر ${album.title}`
                          }
                          title={isPublished ? 'إرجاع لمسودة' : 'نشر'}
                          disabled={toggling || deleting}
                          onClick={() => statusMutation.mutate(album)}
                        >
                          {toggling ? (
                            <LoaderCircle
                              size={15}
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : isPublished ? (
                            <EyeOff size={15} aria-hidden="true" />
                          ) : (
                            <Eye size={15} aria-hidden="true" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={ICON_BTN_DANGER}
                          aria-label={`حذف ${album.title}`}
                          title="حذف"
                          disabled={toggling || deleting}
                          onClick={() => onDelete(album)}
                        >
                          {deleting ? (
                            <LoaderCircle
                              size={15}
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Trash2 size={15} aria-hidden="true" />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
