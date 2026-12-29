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
import { CoverArt } from '@/features/catalog/cover-art'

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
      <div className="admin-page-head">
        <div>
          <h2>الألبومات</h2>
          <p className="admin-sub">ألبومات تجمع كتب بالترتيب اللي يناسبك.</p>
        </div>
        <div className="admin-actions">
          <Link to="/admin/albums/new" className="admin-btn admin-btn--primary">
            <Plus size={15} aria-hidden="true" />
            ألبوم جديد
          </Link>
        </div>
      </div>

      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={15} aria-hidden="true" />
          <label className="sr-only" htmlFor="admin-albums-search">
            ابحث في الألبومات
          </label>
          <input
            id="admin-albums-search"
            type="search"
            className="admin-input"
            placeholder="ابحث بالعنوان أو المعرّف…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <span className="admin-count">
          {albums.length} من {allAlbums.length}
        </span>
        <button
          type="button"
          className="admin-btn admin-btn--ghost admin-btn--sm"
          onClick={() => void albumsQuery.refetch()}
          disabled={albumsQuery.isFetching}
        >
          <RefreshCw
            size={13}
            className={albumsQuery.isFetching ? 'admin-spin' : undefined}
            aria-hidden="true"
          />
          تحديث
        </button>
      </div>

      {actionError && (
        <div className="admin-alert admin-alert--error" role="alert">
          <span>
            <AlertTriangle size={15} aria-hidden="true" /> {actionError}
          </span>
          <button type="button" className="admin-link-btn" onClick={() => setActionError('')}>
            إخفاء
          </button>
        </div>
      )}

      {albumsQuery.isPending ? (
        <div className="admin-empty">جارٍ تحميل الألبومات…</div>
      ) : albumsQuery.isError ? (
        <div className="admin-alert admin-alert--error" role="alert">
          <span>تعذر تحميل الألبومات: {errorMessage(albumsQuery.error)}</span>
          <button
            type="button"
            className="admin-link-btn"
            onClick={() => void albumsQuery.refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      ) : albums.length === 0 ? (
        <div className="admin-card admin-card--pad admin-empty">
          {allAlbums.length === 0
            ? 'لسه مفيش ألبومات. ابدأ بإنشاء أول ألبوم.'
            : 'مفيش نتايج مطابقة للبحث.'}
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <caption className="sr-only">ألبومات المكتبة</caption>
            <thead>
              <tr>
                <th scope="col">الألبوم</th>
                <th scope="col">الكتب</th>
                <th scope="col">الحالة</th>
                <th scope="col">إجراءات</th>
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
                    <td>
                      <div className="admin-book-cell">
                        <CoverArt
                          title={album.title}
                          coverPath={album.cover_path}
                          className="admin-cover"
                        />
                        <div className="admin-book-cell__text">
                          <Link
                            to="/admin/albums/$albumId"
                            params={{ albumId: album.id }}
                            className="admin-book-title"
                          >
                            {album.title}
                          </Link>
                          <span className="admin-book-slug" dir="auto">
                            {album.slug}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>{album.album_books?.length ?? 0}</td>
                    <td>
                      <span
                        className={`admin-badge ${
                          isPublished ? 'admin-badge--published' : 'admin-badge--draft'
                        }`}
                      >
                        {isPublished ? 'منشور' : 'مسودة'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <Link
                          to="/admin/albums/$albumId"
                          params={{ albumId: album.id }}
                          className="admin-icon-btn"
                          aria-label={`تعديل ${album.title}`}
                          title="تعديل"
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          className="admin-icon-btn"
                          aria-label={
                            isPublished ? `إرجاع ${album.title} لمسودة` : `نشر ${album.title}`
                          }
                          title={isPublished ? 'إرجاع لمسودة' : 'نشر'}
                          disabled={toggling || deleting}
                          onClick={() => statusMutation.mutate(album)}
                        >
                          {toggling ? (
                            <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
                          ) : isPublished ? (
                            <EyeOff size={15} aria-hidden="true" />
                          ) : (
                            <Eye size={15} aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          className="admin-icon-btn admin-icon-btn--danger"
                          aria-label={`حذف ${album.title}`}
                          title="حذف"
                          disabled={toggling || deleting}
                          onClick={() => onDelete(album)}
                        >
                          {deleting ? (
                            <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 size={15} aria-hidden="true" />
                          )}
                        </button>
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
