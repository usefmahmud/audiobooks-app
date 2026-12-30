create or replace function public.normalize_ar(input text)
returns text
language sql
immutable
as $$
  select lower(regexp_replace(translate(coalesce(input, ''), 'أإآىةؤئ', 'ااايهوي'), '[ً-ٰٟـ]', '', 'g'))
$$;

create or replace function public.search_book_ids(
  search_text text default '',
  genre_filter text default null,
  author_filter text default null,
  narrator_filter text default null,
  sort_by text default 'newest',
  lim int default 50,
  off int default 0
)
returns setof uuid
language sql
stable
as $$
  select b.id
  from public.books b
  left join public.authors a on a.id = b.author_id
  left join public.narrators n on n.id = b.narrator_id
  where b.status = 'published'
    and (
      coalesce(trim(search_text), '') = ''
      or public.normalize_ar(b.title || ' ' || coalesce(b.description, '') || ' ' || coalesce(a.name, '') || ' ' || coalesce(n.name, ''))
         like '%' || public.normalize_ar(search_text) || '%'
    )
    and (
      coalesce(genre_filter, '') in ('', 'الكل')
      or exists (
        select 1 from public.book_genres bg join public.genres g on g.id = bg.genre_id
        where bg.book_id = b.id and (g.slug = genre_filter or g.name = genre_filter)
      )
    )
    and (coalesce(author_filter, '') in ('', 'الكل') or a.name = author_filter)
    and (coalesce(narrator_filter, '') in ('', 'الكل') or n.name = narrator_filter)
  order by
    case when sort_by = 'oldest' then b.published_at end asc nulls last,
    case when sort_by = 'title' then b.title end asc,
    b.published_at desc nulls last
  limit least(greatest(lim, 1), 100)
  offset greatest(off, 0)
$$;

grant execute on function public.normalize_ar(text) to anon, authenticated;
grant execute on function public.search_book_ids(text, text, text, text, text, int, int) to anon, authenticated;
