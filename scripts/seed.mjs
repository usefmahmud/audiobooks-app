import { createClient } from '@supabase/supabase-js'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const url = process.env.SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } })
const workDir = join(tmpdir(), 'audiobooks-seed-assets')
mkdirSync(workDir, { recursive: true })
const voice = process.env.SEED_TTS_VOICE || 'ar-EG-SalmaNeural'

const books = [
  {
    slug: 'tariq-al-milh',
    title: 'طريق الملح',
    author: 'نادية هارون',
    narrator: 'كريم عادل',
    genres: ['روايات'],
    description:
      'رحلة قافلة صغيرة عبر طريق الملح القديم، تحكيها حفيدة تبحث عن أثر جدها بين الواحات والآبار.',
    cover: ['#0E5B66', '#082F38', '#F2B84B'],
    chapters: [
      { title: 'الرحيل', text: 'لم تكن القافلة تعرف أن الطريق سيطول بها إلى هذا الحد. خرجوا قبل الفجر، والملح يلمع على أكتاف الجمال.' },
      { title: 'البئر', text: 'عند البئر القديم توقف الجميع. قال الجد إن الماء هنا له طعم مختلف، ومن يشرب منه يعود مرة أخرى.' },
      { title: 'العبور', text: 'في منتصف الليل عبروا الوادي. كان الصمت أثقل من أي كلام، وكانت النجوم قريبة إلى حد أن أحدهم مد يده.' },
    ],
  },
  {
    slug: 'bustan-al-layl',
    title: 'بستان الليل',
    author: 'عمر والي',
    narrator: 'سلمى فاروق',
    genres: ['روايات'],
    description: 'في بستان يظهر عند الغروب فقط، تبحث ليلى عن الشجرة التي أخبرها بها جدها قبل أن يختفي.',
    cover: ['#4A1428', '#1D0A14', '#F3D8A8'],
    chapters: [
      { title: 'البوابة', text: 'لم يكن للبستان باب، لكن السياج كان يعرف من يحق له الدخول. توقفت ليلى تنتظر إشارة.' },
      { title: 'الشجرة', text: 'كانت الشجرة أطول من كل ما حولها. على جذعها حروف محفورة، وفي أعلى أغصانها ضوء لا يشبه ضوء المدينة.' },
      { title: 'الندى', text: 'مع أول ضوء، بدأ الندى يتساقط كأنه مطر خفيف. أدركت ليلى أن عليها أن تغادر قبل أن يختفي البستان.' },
    ],
  },
  {
    slug: 'madarat-saghira',
    title: 'مدارات صغيرة',
    author: 'لينا فارس',
    narrator: 'كريم عادل',
    genres: ['علوم'],
    description: 'مقالات قصيرة عن العلم في الحياة اليومية، من مدارات الكواكب إلى مدارات الأفكار في رأس الإنسان.',
    cover: ['#1A2A5B', '#0A1028', '#F07F5E'],
    chapters: [
      { title: 'المدار', text: 'كل شيء يدور حول شيء آخر. الأرض حول الشمس، والقمر حول الأرض، وحتى انتباهنا له طريق يعود منه.' },
      { title: 'الضوء', text: 'ما نراه من النجوم ليس حاضره، بل ماضيه. الضوء يصلنا متأخراً، ونحن نسمي ذلك الحاضر.' },
      { title: 'المسافة', text: 'في الفضاء لا معنى للكلمة كما نعرفها على الأرض. المسافة هناك وقت، والوقت هناك مسافة.' },
    ],
  },
  {
    slug: 'fawanis-waraq',
    title: 'فوانيس ورق',
    author: 'سامي نبيل',
    narrator: 'سلمى فاروق',
    genres: ['تاريخ'],
    description: 'حكايات من دفاتر صناع الفوانيس في القاهرة القديمة، وأثرهم في ليالي المدينة قبل الكهرباء.',
    cover: ['#5C2A1A', '#24100A', '#F2C166'],
    chapters: [
      { title: 'الورشة', text: 'في درب ضيق قرب باب الشعرية كانت الورشة تفتح أبوابها مع أذان الفجر. هنا تُصنع الفوانيس من الألمنيوم والورق.' },
      { title: 'الموسم', text: 'في رمضان كان الطلب يزيد أضعافاً. ينزل الصانع إلى السوق فجراً، ثم يعود ليكمل ما بدأه.' },
      { title: 'النور', text: 'قبل أن تصل الكهرباء إلى الحواري، كان لون كل فانوس يعني شيئاً لمن يعبر الطريق في الليل.' },
    ],
  },
  {
    slug: 'zill-al-nakhil',
    title: 'ظل النخيل',
    author: 'مريم سعيد',
    narrator: 'كريم عادل',
    genres: ['روايات'],
    description: 'ثلاث نساء من ثلاث أجيال يعشن في بيت واحد على حافة الواحة، ولكل واحدة حكاية لم تُقل بعد.',
    cover: ['#2E4A2A', '#101C0E', '#E9B872'],
    chapters: [
      { title: 'البيت', text: 'البيت قديم، لكن ظل النخيل يجعله يبدو أصغر كلما مرت السنون. تعرف النسوة مواعيد الظل أكثر مما يعرفن مواعيد القطار.' },
      { title: 'الراوية', text: 'قالت الجدة إن الحكاية لا تبدأ من أولها، بل من اللحظة التي يقرر فيها أحدهم أن يسمع.' },
    ],
  },
  {
    slug: 'arqam-fi-al-sama',
    title: 'أرقام في السماء',
    author: 'يوسف حمدي',
    narrator: 'سلمى فاروق',
    genres: ['علوم'],
    description: 'جولة هادئة في الفلك القديم وكيف قرأ الإنسان النجوم قبل أن يملك تلسكوباً.',
    cover: ['#2A1B4A', '#120A24', '#F6A56B'],
    chapters: [
      { title: 'النجم', text: 'قبل أن تُعطى النجوم أسماء، كانت مجرد نقاط تضيء الليل. ثم جاء من يسأل: كم؟ ولماذا؟' },
      { title: 'الخريطة', text: 'رسم الإنسان خرائط للسماء قبل أن يرسم خرائط للأرض. كان يبحث عن طريق، فوجد حكايات.' },
    ],
  },
]

const albums = [
  {
    slug: 'hikayat-al-tariq',
    title: 'حكايات الطريق',
    description: 'ثلاث كتب عن السفر والانتظار والعودة.',
    cover: ['#123C4A', '#061A20', '#F47A5A'],
    books: ['tariq-al-milh', 'bustan-al-layl', 'madarat-saghira'],
  },
  {
    slug: 'qabl-al-nawm',
    title: 'قبل النوم',
    description: 'حكايات هادئة تناسب آخر الليل.',
    cover: ['#231C3C', '#0D0A1A', '#E9B872'],
    books: ['fawanis-waraq', 'zill-al-nakhil', 'arqam-fi-al-sama'],
  },
]

function esc(s) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function coverSvg({ title, subtitle, colors }) {
  const [from, to, accent] = colors
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="840" viewBox="0 0 600 840">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>
    <radialGradient id="r" cx="75%" cy="22%" r="55%"><stop stop-color="${accent}" stop-opacity=".9"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="600" height="840" fill="url(#g)"/>
  <rect width="600" height="840" fill="url(#r)"/>
  <circle cx="440" cy="190" r="95" fill="${accent}" opacity=".9"/>
  <path d="M0 610 C160 520 270 650 420 560 S600 540 600 540 L600 840 L0 840Z" fill="${to}" opacity=".72"/>
  <path d="M0 700 C130 640 240 735 390 665 S600 650 600 650 L600 840 L0 840Z" fill="${from}" opacity=".8"/>
  <text x="48" y="742" fill="#fff8ef" font-family="Alexandria, Tahoma, sans-serif" font-size="54" font-weight="700" direction="rtl" text-anchor="end" transform="translate(0 0)">${esc(title)}</text>
  <text x="48" y="790" fill="#fff8ef" opacity=".75" font-family="IBM Plex Sans Arabic, Tahoma, sans-serif" font-size="24" direction="rtl">${esc(subtitle || '')}</text>
</svg>`
}

async function uploadCover(slug, svg) {
  const path = `${slug}.svg`
  const { error } = await supabase.storage.from('covers').upload(path, Buffer.from(svg), {
    contentType: 'image/svg+xml',
    upsert: true,
  })
  if (error) throw error
  return path
}

function makeAudio(slug, index, text) {
  const path = join(workDir, `${slug}-${index}.mp3`)
  if (!existsSync(path)) {
    execFileSync('edge-tts', ['--voice', voice, '--text', text, '--write-media', path], { stdio: 'pipe' })
  }
  return path
}

function durationOf(path) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path], { encoding: 'utf8' })
  return Math.round(Number(out.trim()))
}

async function upsertName(table, name) {
  const { data, error } = await supabase.from(table).upsert({ name }, { onConflict: 'name' }).select().single()
  if (error) throw error
  return data.id
}

async function main() {
  await supabase.from('featured').delete().neq('position', 99)
  await supabase.from('album_books').delete().neq('position', 99)
  await supabase.from('albums').delete().neq('slug', '')
  await supabase.from('chapters').delete().neq('title', '')
  await supabase.from('book_genres').delete().neq('book_id', '00000000-0000-0000-0000-000000000000')
  await supabase.from('books').delete().neq('slug', '')

  const genreIds = {}
  for (const genre of ['روايات', 'تاريخ', 'علوم', 'أعمال']) {
    const { data, error } = await supabase.from('genres').upsert({ name: genre, slug: genre === 'روايات' ? 'novels' : genre === 'تاريخ' ? 'history' : genre === 'علوم' ? 'science' : 'business' }, { onConflict: 'name' }).select().single()
    if (error) throw error
    genreIds[genre] = data.id
  }

  const bookIds = {}
  for (const book of books) {
    const authorId = await upsertName('authors', book.author)
    const narratorId = await upsertName('narrators', book.narrator)
    const coverPath = await uploadCover(book.slug, coverSvg({ title: book.title, subtitle: book.author, colors: book.cover }))
    const { data, error } = await supabase.from('books').upsert({
      slug: book.slug,
      title: book.title,
      description: book.description,
      cover_path: coverPath,
      author_id: authorId,
      narrator_id: narratorId,
      language: 'ar',
      status: 'published',
      rights_note: 'Internal demo content — sample only',
      published_at: new Date().toISOString(),
    }, { onConflict: 'slug' }).select().single()
    if (error) throw error
    bookIds[book.slug] = data.id
    for (const genre of book.genres) {
      await supabase.from('book_genres').upsert({ book_id: data.id, genre_id: genreIds[genre] })
    }
    for (const [i, chapter] of book.chapters.entries()) {
      const audioFile = makeAudio(book.slug, i + 1, chapter.text)
      const audioPath = `${book.slug}/${String(i + 1).padStart(2, '0')}.mp3`
      const { error: uploadError } = await supabase.storage.from('audio').upload(audioPath, readFileSync(audioFile), { contentType: 'audio/mpeg', upsert: true })
      if (uploadError) throw uploadError
      const { error: chapterError } = await supabase.from('chapters').upsert({
        book_id: data.id,
        title: chapter.title,
        position: i + 1,
        audio_path: audioPath,
        duration_sec: durationOf(audioFile),
      })
      if (chapterError) throw chapterError
    }
    console.log(`seeded book: ${book.slug}`)
  }

  for (const album of albums) {
    const coverPath = await uploadCover(album.slug, coverSvg({ title: album.title, subtitle: `${album.books.length} كتب`, colors: album.cover }))
    const { data, error } = await supabase.from('albums').upsert({
      slug: album.slug,
      title: album.title,
      description: album.description,
      cover_path: coverPath,
      status: 'published',
      published_at: new Date().toISOString(),
    }, { onConflict: 'slug' }).select().single()
    if (error) throw error
    for (const [i, slug] of album.books.entries()) {
      const { error: linkError } = await supabase.from('album_books').upsert({ album_id: data.id, book_id: bookIds[slug], position: i + 1 })
      if (linkError) throw linkError
    }
    console.log(`seeded album: ${album.slug}`)
  }

  await supabase.from('featured').delete().neq('position', 99)
  await supabase.from('featured').insert({ book_id: bookIds['tariq-al-milh'], position: 1 })
  console.log('seed complete')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
