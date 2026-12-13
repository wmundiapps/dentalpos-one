-- Agendamento online da Clínica Ravel (rodar uma vez): agenda "Clínica Escola" + horários 9:00-11:45 e 14:00-17:30, seg a sex.
-- Projeto: DentalPos One / Completodonto (lfeqfzvmasqnnmqvkjyg).
insert into "User" (id,"clinicId","tenantId",email,password,"firstName","lastName",role,"isActive","createdAt","updatedAt")
values ('cxu-agenda-clinica-escola','cmu2rt54z0001nta95jn2544c','demo-6bf26106-589e-4520-a126-794e66c427bb','agenda.clinicaescola@interno.invalid','sem-login','Clínica','Escola','STAFF',true,now(),now())
on conflict (id) do nothing;
insert into "Doctor" (id,"clinicId","tenantId","userId",cro,specialty,"isActive","createdAt","updatedAt")
values ('cxd-agenda-clinica-escola','cmu2rt54z0001nta95jn2544c','demo-6bf26106-589e-4520-a126-794e66c427bb','cxu-agenda-clinica-escola','AGENDA','Clínica Escola',true,now(),now())
on conflict (id) do nothing;
insert into "Schedule" (id,"clinicId","tenantId","userId","doctorId","dayOfWeek","startTime","endTime","slotDuration","createdAt","updatedAt")
select 'cxs-agenda-escola-'||d,'cmu2rt54z0001nta95jn2544c','demo-6bf26106-589e-4520-a126-794e66c427bb','cxu-agenda-clinica-escola','cxd-agenda-clinica-escola',d,'09:00','18:00',30,now(),now()
from generate_series(1,5) d
on conflict (id) do nothing;
update "TenantFeatureFlag" set enabled=true, metadata=jsonb_build_object('version',1,'slots',(select jsonb_object_agg(v.doc,l.days) from (values ('cmu2rt5if0005nta9dz0zu3iq'),('cxd2510c87f5e798e82ee001'),('cxd-agenda-clinica-escola')) v(doc) cross join lateral (select jsonb_object_agg(d::text,(select jsonb_agg(to_char(t,'HH24:MI') order by t) from (select generate_series(timestamp '2000-01-01 09:00',timestamp '2000-01-01 11:45',interval '15 min') t union all select generate_series(timestamp '2000-01-01 14:00',timestamp '2000-01-01 17:30',interval '15 min')) x)) as days from generate_series(1,5) d) l))
where "clinicId"='cmu2rt54z0001nta95jn2544c' and key='ONLINE_BOOKING_SLOTS';
select (select count(*) from "Schedule" where "doctorId"='cxd-agenda-clinica-escola') as jornadas_escola, (select count(*) from jsonb_object_keys((select metadata->'slots' from "TenantFeatureFlag" where "clinicId"='cmu2rt54z0001nta95jn2544c' and key='ONLINE_BOOKING_SLOTS'))) as agendas_online;
