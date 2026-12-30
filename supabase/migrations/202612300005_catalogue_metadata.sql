-- Curated metadata for the four published demo audiobooks.
-- Sources: author names checked against the books' catalogue pages (Shamela / Wikipedia / Internet Archive).
-- Narrator "استوديو أصداء" is the house label for the current demo audio files; replace per book when external narration is licensed.
insert into public.authors (name) values
  ('خالد محمد خالد'),
  ('راغب السرجاني'),
  ('صفي الرحمن المباركفوري'),
  ('ياسين سويد')
on conflict (name) do nothing;

insert into public.narrators (name) values ('استوديو أصداء')
on conflict (name) do nothing;

insert into public.genres (name, slug) values
  ('السيرة النبوية', 'al-sira-al-nabawiyya'),
  ('التاريخ الإسلامي', 'al-tarikh-al-islami'),
  ('الصحابة والتابعون', 'al-sahaba-wal-tabiin'),
  ('الأندلس', 'al-andalus'),
  ('الفتوحات الإسلامية', 'al-futouhat-al-islamiyya')
on conflict (slug) do nothing;

update public.books b set author_id = a.id, narrator_id = n.id
from public.authors a, public.narrators n
where n.name = 'استوديو أصداء'
and (
  (b.slug = 'rijal-hawl-al-rasul' and a.name = 'خالد محمد خالد') or
  (b.slug = 'al-andalus-min-al-fath-ila-al-suqut' and a.name = 'راغب السرجاني') or
  (b.slug = 'al-raheeq-al-makhtoom' and a.name = 'صفي الرحمن المباركفوري') or
  (b.slug = 'maarik-khalid-ibn-al-waleed' and a.name = 'ياسين سويد')
);

insert into public.book_genres (book_id, genre_id)
select b.id, g.id from public.books b, public.genres g
where
  (b.slug = 'rijal-hawl-al-rasul' and g.slug in ('al-sira-al-nabawiyya', 'al-sahaba-wal-tabiin')) or
  (b.slug = 'al-andalus-min-al-fath-ila-al-suqut' and g.slug in ('al-tarikh-al-islami', 'al-andalus')) or
  (b.slug = 'al-raheeq-al-makhtoom' and g.slug in ('al-sira-al-nabawiyya')) or
  (b.slug = 'maarik-khalid-ibn-al-waleed' and g.slug in ('al-tarikh-al-islami', 'al-futouhat-al-islamiyya'))
on conflict do nothing;
