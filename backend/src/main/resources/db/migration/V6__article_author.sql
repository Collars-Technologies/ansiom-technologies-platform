-- Articles need an author before they can be edited and published again in the admin panel.
insert into blog_authors (slug, name, bio_en, bio_hi) values
  ('at-cnc-team', 'AT CNC team', 'Written by the team at Ansiom Technologies, Jodhpur.', 'Ansiom Technologies, जोधपुर की टीम द्वारा लिखा गया।');
update blog_posts set author_id = (select id from blog_authors where slug = 'at-cnc-team') where author_id is null;
