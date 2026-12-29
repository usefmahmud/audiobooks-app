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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

const ALERT_ERROR =
  'flex items-center justify-between gap-2.5 rounded-[var(--radius-sm)] bg-red-500/15 px-2.5 py-2 text-xs leading-normal text-red-200 [[data-theme=light]_&]:text-[#9f1c14]'
const LINK_BTN =
  'cursor-pointer whitespace-nowrap border-0 bg-transparent p-0 text-[11.5px] font-semibold text-current underline underline-offset-[3px]'
const LINK = 'font-semibold text-accent-text hover:underline hover:underline-offset-[3px]'
const EMPTY =
  'rounded-[var(--radius-md)] border border-dashed border-border bg-card/55 px-3.5 py-[22px] text-center text-[12.5px] text-muted-foreground'
const TABLE =
  'w-full border-collapse text-[12.5px] [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover]:bg-foreground/[0.03]'
const TH =
  'whitespace-nowrap border-b border-border bg-foreground/5 px-3 py-2 text-start text-[11px] font-semibold text-muted-foreground'
const TD = 'border-b border-border/70 px-3 py-2 align-middle'
const CARD =
  'rounded-[var(--radius-md)] p-3.5 shadow-none max-[760px]:p-3'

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
      <div className="flex flex-wrap items-end justify-between gap-3 max-[760px]:flex-col max-[760px]:items-start max-[760px]:gap-1.5">
        <div>
          <h2 className="m-0 font-display text-[clamp(20px,2.2vw,24px)] font-bold leading-[1.3]">
            نظرة عامة
          </h2>
          <p className="mt-0.5 text-xs leading-normal text-muted-foreground">
            ملخص سريع لمحتوى أصداء واستخدامه.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button asChild size="sm">
            <Link to="/admin/books/new">
              <Plus size={15} aria-hidden="true" />
              كتاب جديد
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm" className="border border-border">
            <Link to="/admin/albums/new">
              <Plus size={15} aria-hidden="true" />
              ألبوم جديد
            </Link>
          </Button>
        </div>
      </div>

      {overviewQuery.isPending && <div className={EMPTY}>جارٍ تحميل الإحصائيات…</div>}

      {overviewQuery.isError && (
        <div className={ALERT_ERROR} role="alert">
          <span className="inline-flex items-start gap-1.5">
            <AlertTriangle size={15} aria-hidden="true" /> تعذر تحميل الإحصائيات:{' '}
            {errorMessage(overviewQuery.error)}
          </span>
          <button
            type="button"
            className={LINK_BTN}
            onClick={() => void overviewQuery.refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {data && (
        <>
          <div
            className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-2.5 max-[760px]:grid-cols-[repeat(auto-fit,minmax(120px,1fr))]"
            aria-label="إحصائيات المحتوى"
          >
            <Card className="flex flex-col gap-1 rounded-[var(--radius-md)] px-3.5 py-3 shadow-none">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-foreground">
                <BookOpen size={14} aria-hidden="true" /> الكتب
              </span>
              <strong className="font-display text-2xl font-bold leading-[1.15]">
                {number(data.counts.books)}
              </strong>
              <span className="text-[11px] text-muted-foreground">
                {number(data.counts.publishedBooks)} منشور · {number(data.counts.draftBooks)} مسودة
              </span>
            </Card>
            <Card className="flex flex-col gap-1 rounded-[var(--radius-md)] px-3.5 py-3 shadow-none">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-foreground">
                <FileAudio size={14} aria-hidden="true" /> الفصول
              </span>
              <strong className="font-display text-2xl font-bold leading-[1.15]">
                {number(data.counts.chapters)}
              </strong>
              <span className="text-[11px] text-muted-foreground">فصول صوتية في المكتبة</span>
            </Card>
            <Card className="flex flex-col gap-1 rounded-[var(--radius-md)] px-3.5 py-3 shadow-none">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-foreground">
                <Disc3 size={14} aria-hidden="true" /> الألبومات
              </span>
              <strong className="font-display text-2xl font-bold leading-[1.15]">
                {number(data.counts.albums)}
              </strong>
              <span className="text-[11px] text-muted-foreground">ألبومات مُنسّقة</span>
            </Card>
            <Card className="flex flex-col gap-1 rounded-[var(--radius-md)] px-3.5 py-3 shadow-none">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-foreground">
                <Users size={14} aria-hidden="true" /> المستخدمون
              </span>
              <strong className="font-display text-2xl font-bold leading-[1.15]">
                {number(data.counts.users)}
              </strong>
              <span className="text-[11px] text-muted-foreground">حسابات مسجّلة</span>
            </Card>
            <Card className="flex flex-col gap-1 rounded-[var(--radius-md)] px-3.5 py-3 shadow-none">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-foreground">
                <Clock size={14} aria-hidden="true" /> مرات التشغيل
              </span>
              <strong className="font-display text-2xl font-bold leading-[1.15]">
                {number(data.counts.plays)}
              </strong>
              <span className="text-[11px] text-muted-foreground">إجمالي أحداث التشغيل</span>
            </Card>
          </div>

          <div className="grid grid-cols-2 gap-3 max-[1080px]:grid-cols-1">
            <Card
              className={CARD}
              role="region"
              aria-labelledby="overview-top-books"
            >
              <div className="mb-2.5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3
                    id="overview-top-books"
                    className="m-0 text-sm font-bold leading-[1.3]"
                  >
                    أكثر الكتب استماعًا
                  </h3>
                  <p className="mt-0.5 text-xs leading-normal text-muted-foreground">
                    من آخر 1000 حدث تشغيل مسجّل.
                  </p>
                </div>
              </div>
              {data.topBooks.length === 0 ? (
                <div className={EMPTY}>لسه مفيش استماعات متسجّلة.</div>
              ) : (
                <div className="overflow-x-auto rounded-[var(--radius-md)] border border-border bg-card">
                  <table className={TABLE}>
                    <thead>
                      <tr>
                        <th scope="col" className={TH}>#</th>
                        <th scope="col" className={TH}>الكتاب</th>
                        <th scope="col" className={TH}>المؤلف</th>
                        <th scope="col" className={TH}>التشغيلات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.topBooks.map((book, index) => (
                        <tr key={book.id}>
                          <td className={`${TD} text-muted-foreground`}>{index + 1}</td>
                          <td className={TD}>
                            <Link
                              to="/admin/books/$bookId"
                              params={{ bookId: book.id }}
                              className={LINK}
                            >
                              {book.title}
                            </Link>
                          </td>
                          <td className={TD}>{book.author || '—'}</td>
                          <td className={TD}>{number(book.plays)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card
              className={CARD}
              role="region"
              aria-labelledby="overview-recent-books"
            >
              <div className="mb-2.5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3
                    id="overview-recent-books"
                    className="m-0 text-sm font-bold leading-[1.3]"
                  >
                    أحدث الكتب
                  </h3>
                  <p className="mt-0.5 text-xs leading-normal text-muted-foreground">
                    آخر 5 كتب اتضافت للمكتبة.
                  </p>
                </div>
                <Link to="/admin/books" className={LINK}>
                  كل الكتب
                </Link>
              </div>
              {data.recentBooks.length === 0 ? (
                <div className={EMPTY}>لسه مفيش كتب. ابدأ بإضافة أول كتاب.</div>
              ) : (
                <div className="overflow-x-auto rounded-[var(--radius-md)] border border-border bg-card">
                  <table className={TABLE}>
                    <thead>
                      <tr>
                        <th scope="col" className={TH}>الكتاب</th>
                        <th scope="col" className={TH}>الحالة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentBooks.map((book) => (
                        <tr key={book.id}>
                          <td className={TD}>
                            <Link
                              to="/admin/books/$bookId"
                              params={{ bookId: book.id }}
                              className={LINK}
                            >
                              {book.title}
                            </Link>
                          </td>
                          <td className={TD}>
                            <Badge
                              variant={book.status === 'published' ? 'accent' : 'secondary'}
                              className={
                                book.status === 'published'
                                  ? undefined
                                  : 'border-transparent bg-muted-foreground/15 text-muted-foreground'
                              }
                            >
                              {book.status === 'published' ? 'منشور' : 'مسودة'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <div className="flex flex-wrap items-center justify-start gap-1.5">
            <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
              <Link to="/admin/taxonomy">إدارة المؤلفين والرواة والتصنيفات</Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              onClick={() => void overviewQuery.refetch()}
              disabled={overviewQuery.isFetching}
            >
              <RefreshCw
                size={13}
                className={overviewQuery.isFetching ? 'animate-spin' : undefined}
                aria-hidden="true"
              />
              تحديث الأرقام
            </Button>
          </div>
        </>
      )}
    </>
  )
}
