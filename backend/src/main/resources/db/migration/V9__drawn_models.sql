-- The website chose its own drawn 3D models by the address of the machine, so a new address or a copy
-- lost the model. The link is now part of the record. Uploaded models still come first.
alter table machines add column drawn_model varchar(40);
update machines m
   set drawn_model = d.model
  from (values
         ('double-head-stone-engraving-cnc', 'double-head-router'),
         ('double-head-stone-profiling-cnc', 'double-head-router'),
         ('5-axis-stone-bridge-saw', 'bridge-saw'),
         ('atl-3015-fiber-laser-cutting-machine', 'fiber-laser')) d (slug, model)
 where m.slug = d.slug or m.slug like d.slug || '-copy%';
