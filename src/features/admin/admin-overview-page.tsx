import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  BookOpen,
  Clock,
  Disc3,
  FileAudio,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react'
import { fetchAdminOverview } from '@/features/admin/admin-api'
import { errorMessage } from '@/features/admin/admin-utils'

function number(value: number) {
  return value.toLocaleString('en-US')
}

export function AdminOverviewPage() {
  const overviewQuery = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: fetchAdminOverview,
  })

  const data = overviewQuery.data

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h2>نظرة عامة</h2>
          <p className="admin-sub">ملخص سريع لمحتوى أصداء واستخدامه.</p>
        </div>
        <div className="admin-actions">
          <Link to="/admin/books/new" className="admin-btn admin-btn--primary">
            <Plus size={15} aria-hidden="true" />
            كتاب جديد
          </Link>
          <Link to="/admin/albums/new" className="admin-btn admin-btn--secondary">
            <Plus size={15} aria-hidden="true" />
            ألبوم جديد
          </Link>
        </div>
      </div>

      {overviewQuery.isPending && <div className="admin-empty">جارٍ تحميل الإحصائيات…</div>}

      {overviewQuery.isError && (
        <div className="admin-alert admin-alert--error" role="alert">
          <span>
            <AlertTriangle size={15} aria-hidden="true" /> تعذر تحميل الإحصائيات:{' '}
            {errorMessage(overviewQuery.error)}
          </span>
          <button
            type="button"
            className="admin-link-btn"
            onClick={() => void overviewQuery.refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {data && (
        <>
          <div className="admin-stats" aria-label="إحصائيات المحتوى">
            <div className="admin-stat">
              <span className="admin-stat__label">
                <BookOpen size={14} aria-hidden="true" /> الكتب
              </span>
              <strong className="admin-stat__value">{number(data.counts.books)}</strong>
              <span className="admin-stat__hint">
                {number(data.counts.publishedBooks)} منشور · {number(data.counts.draftBooks)} مسودة
              </span>
            </div>
            <div className="admin-stat">
              <span className="admin-stat__label">
                <FileAudio size={14} aria-hidden="true" /> الفصول
              </span>
              <strong className="admin-stat__value">{number(data.counts.chapters)}</strong>
              <span className="admin-stat__hint">فصول صوتية في المكتبة</span>
            </div>
            <div className="admin-stat">
              <span className="admin-stat__label">
                <Disc3 size={14} aria-hidden="true" /> الألبومات
              </span>
              <strong className="admin-stat__value">{number(data.counts.albums)}</strong>
              <span className="admin-stat__hint">ألبومات مُنسّقة</span>
            </div>
            <div className="admin-stat">
              <span className="admin-stat__label">
                <Users size={14} aria-hidden="true" /> المستخدمون
              </span>
              <strong className="admin-stat__value">{number(data.counts.users)}</strong>
              <span className="admin-stat__hint">حسابات مسجّلة</span>
            </div>
            <div className="admin-stat">
              <span className="admin-stat__label">
                <Clock size={14} aria-hidden="true" /> مرات التشغيل
              </span>
              <strong className="admin-stat__value">{number(data.counts.plays)}</strong>
              <span className="admin-stat__hint">إجمالي أحداث التشغيل</span>
            </div>
          </div>

          <div className="admin-overview-grid">
            <section className="admin-card admin-card--pad" aria-labelledby="overview-top-books">
              <div className="admin-section-head">
                <div>
                  <h3 id="overview-top-books">أكثر الكتب استماعًا</h3>
                  <p className="admin-sub">من آخر 1000 حدث تشغيل مسجّل.</p>
                </div>
              </div>
              {data.topBooks.length === 0 ? (
                <div className="admin-empty">لسه مفيش استماعات متسجّلة.</div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">الكتاب</th>
                        <th scope="col">المؤلف</th>
                        <th scope="col">التشغيلات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.topBooks.map((book, index) => (
                        <tr key={book.id}>
                          <td className="admin-muted">{index + 1}</td>
                          <td>
                            <Link
                              to="/admin/books/$bookId"
                              params={{ bookId: book.id }}
                              className="admin-link"
                            >
                              {book.title}
                            </Link>
                          </td>
                          <td>{book.author || '—'}</td>
                          <td>{number(book.plays)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="admin-card admin-card--pad" aria-labelledby="overview-recent-books">
              <div className="admin-section-head">
                <div>
                  <h3 id="overview-recent-books">أحدث الكتب</h3>
                  <p className="admin-sub">آخر 5 كتب اتضافت للمكتبة.</p>
                </div>
                <Link to="/admin/books" className="admin-link">
                  كل الكتب
                </Link>
              </div>
              {data.recentBooks.length === 0 ? (
                <div className="admin-empty">لسه مفيش كتب. ابدأ بإضافة أول كتاب.</div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">الكتاب</th>
                        <th scope="col">الحالة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentBooks.map((book) => (
                        <tr key={book.id}>
                          <td>
                            <Link
                              to="/admin/books/$bookId"
                              params={{ bookId: book.id }}
                              className="admin-link"
                            >
                              {book.title}
                            </Link>
                          </td>
                          <td>
                            <span
                              className={`admin-badge ${
                                book.status === 'published'
                                  ? 'admin-badge--published'
                                  : 'admin-badge--draft'
                              }`}
                            >
                              {book.status === 'published' ? 'منشور' : 'مسودة'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <div className="admin-actions admin-overview-shortcuts">
            <Link to="/admin/taxonomy" className="admin-btn admin-btn--ghost admin-btn--sm">
              إدارة المؤلفين والرواة والتصنيفات
            </Link>
            <button
              type="button"
              className="admin-btn admin-btn--ghost admin-btn--sm"
              onClick={() => void overviewQuery.refetch()}
              disabled={overviewQuery.isFetching}
            >
              <RefreshCw
                size={13}
                className={overviewQuery.isFetching ? 'admin-spin' : undefined}
                aria-hidden="true"
              />
              تحديث الأرقام
            </button>
          </div>
        </>
      )}
    </>
  )
}
