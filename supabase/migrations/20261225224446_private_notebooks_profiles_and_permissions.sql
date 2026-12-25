-- Paris Élégance: private notebooks, active membership, least-privilege permissions.
create schema pe_private;
revoke all on schema pe_private from public, anon, authenticated;
grant usage on schema pe_private to authenticated;

alter table public.rooms
  add column name text not null default 'Carnet privé',
  add column description text not null default '',
  add column cover_data text;
update public.rooms r set name=m.display_name
from public.room_members m where m.room_id=r.id and m.user_id=r.owner_id and char_length(btrim(m.display_name)) between 1 and 40;
alter table public.rooms
  add constraint pe_room_name_check check (char_length(btrim(name)) between 1 and 40),
  add constraint pe_room_description_check check (char_length(description)<=240),
  add constraint pe_room_cover_check check (cover_data is null or (octet_length(cover_data)<=150000 and cover_data ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'));
alter table public.room_members
  add column permission text not null default 'editor' check (permission in ('editor','viewer')),
  add column active boolean not null default true;
create index pe_active_member_lookup on public.room_members(user_id,room_id) where active;

-- Server-side authorization: no trust in editable profile metadata.
create function pe_private.real_user() returns boolean language sql stable security invoker set search_path='' as $$
  select auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
$$;
create function pe_private.is_member(p_room uuid) returns boolean language sql stable security definer set search_path='' as $$
  select pe_private.real_user() and exists(select 1 from public.room_members m where m.room_id=p_room and m.user_id=auth.uid() and m.active)
$$;
create function pe_private.is_owner(p_room uuid) returns boolean language sql stable security definer set search_path='' as $$
  select pe_private.is_member(p_room) and exists(select 1 from public.rooms r where r.id=p_room and r.owner_id=auth.uid())
$$;
create function pe_private.can_edit(p_room uuid) returns boolean language sql stable security definer set search_path='' as $$
  select pe_private.real_user() and exists(
    select 1 from public.room_members m join public.rooms r on r.id=m.room_id
    where m.room_id=p_room and m.user_id=auth.uid() and m.active and (m.permission='editor' or r.owner_id=auth.uid())
  )
$$;

-- Retain compatibility for existing policies/clients, but underlying helpers are outside the exposed schema.
create or replace function public.is_room_member(p_room uuid) returns boolean language sql stable security invoker set search_path='' as $$
  select pe_private.is_member(p_room)
$$;
create or replace function public.is_room_owner(p_room uuid) returns boolean language sql stable security invoker set search_path='' as $$
  select pe_private.is_owner(p_room)
$$;

alter policy room_members_select on public.room_members using (active and public.is_room_member(room_id));
alter policy custom_places_insert on public.custom_places with check (pe_private.can_edit(room_id) and creator_id=(select auth.uid()));
alter policy "Members can suggest date ideas" on public.room_date_ideas with check (pe_private.can_edit(room_id) and added_by=(select auth.uid()));
alter policy "Members can remove date ideas" on public.room_date_ideas using (pe_private.can_edit(room_id));
revoke update,truncate,references,trigger on public.room_date_ideas from authenticated;
revoke all on public.rooms from anon, authenticated;
revoke insert,update,delete,truncate,references,trigger on public.room_members from anon, authenticated;

-- Every write checks the current authenticated member/owner inside the trusted database.
create function pe_private.create_room(p_name text,p_display_name text) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  rid uuid:=gen_random_uuid();
  token text:=encode(extensions.gen_random_bytes(32),'hex');
  uid uuid:=auth.uid();
begin
  if not pe_private.real_user() then raise exception 'Connexion par e-mail nécessaire'; end if;
  if char_length(btrim(coalesce(p_name,''))) not between 1 and 40 or char_length(btrim(coalesce(p_display_name,''))) not between 1 and 40 then
    raise exception 'Nom ou pseudo invalide'; end if;
  insert into public.rooms(id,owner_id,invite_hash,name) values(rid,uid,encode(extensions.digest(token,'sha256'),'hex'),btrim(p_name));
  insert into public.room_members(room_id,user_id,display_name,permission,active) values(rid,uid,btrim(p_display_name),'editor',true);
  return jsonb_build_object('room_id',rid,'invite_token',token);
end $$;
create function pe_private.join_room(p_room uuid,p_token text,p_name text) returns boolean language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); saved_hash text;
begin
  if not pe_private.real_user() then raise exception 'Connexion par e-mail nécessaire'; end if;
  if char_length(btrim(coalesce(p_name,''))) not between 1 and 40 then raise exception 'Pseudo invalide'; end if;
  select r.invite_hash into saved_hash from public.rooms r where r.id=p_room for update;
  if pe_private.is_member(p_room) then return true; end if;
  if saved_hash is null or coalesce(p_token,'') !~ '^[0-9a-f]{64}$' or saved_hash<>encode(extensions.digest(p_token,'sha256'),'hex') then raise exception 'Invitation invalide ou expirée'; end if;
  insert into public.room_members(room_id,user_id,display_name,permission,active) values(p_room,uid,btrim(p_name),'editor',true)
  on conflict (room_id,user_id) do update set active=true,display_name=excluded.display_name;
  return true;
end $$;
create function pe_private.rotate_invite(p_room uuid) returns text language plpgsql security definer set search_path='' as $$
declare token text:=encode(extensions.gen_random_bytes(32),'hex');
begin
  if not pe_private.is_owner(p_room) then raise exception 'Action réservée au propriétaire'; end if;
  update public.rooms set invite_hash=encode(extensions.digest(token,'sha256'),'hex') where id=p_room;
  return token;
end $$;
create function pe_private.list_rooms() returns table(room_id uuid,name text,description text,cover_data text,owner_id uuid,role text,display_name text,joined_at timestamptz)
language sql stable security definer set search_path='' as $$
  select r.id,r.name,r.description,r.cover_data,r.owner_id,case when r.owner_id=auth.uid() then 'owner' else m.permission end,m.display_name,m.joined_at
  from public.room_members m join public.rooms r on r.id=m.room_id
  where pe_private.real_user() and m.user_id=auth.uid() and m.active order by r.created_at,r.id
$$;
create function pe_private.update_room(p_room uuid,p_name text,p_description text,p_cover_data text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not pe_private.is_owner(p_room) then raise exception 'Action réservée au propriétaire'; end if;
  if char_length(btrim(coalesce(p_name,''))) not between 1 and 40 then raise exception 'Nom de carnet invalide'; end if;
  if char_length(coalesce(p_description,''))>240 then raise exception 'Description trop longue'; end if;
  if p_cover_data is not null and (octet_length(p_cover_data)>150000 or p_cover_data !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$') then raise exception 'Couverture JPEG invalide'; end if;
  update public.rooms set name=btrim(p_name),description=coalesce(p_description,''),cover_data=p_cover_data where id=p_room;
end $$;
create function pe_private.set_member_role(p_room uuid,p_member uuid,p_role text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not pe_private.is_owner(p_room) then raise exception 'Action réservée au propriétaire'; end if;
  if p_member=auth.uid() or p_role is null or p_role not in ('editor','viewer') then raise exception 'Permission invalide'; end if;
  perform 1 from public.rooms where id=p_room for update;
  update public.room_members set permission=p_role where room_id=p_room and user_id=p_member and active;
  if not found then raise exception 'Membre introuvable'; end if;
end $$;
create function pe_private.remove_member(p_room uuid,p_member uuid) returns text language plpgsql security definer set search_path='' as $$
declare token text;
begin
  if not pe_private.is_owner(p_room) then raise exception 'Action réservée au propriétaire'; end if;
  if p_member=auth.uid() then raise exception 'Le propriétaire ne peut pas se retirer'; end if;
  perform 1 from public.rooms where id=p_room for update;
  update public.room_members set active=false where room_id=p_room and user_id=p_member and active;
  if not found then raise exception 'Membre introuvable'; end if;
  token:=pe_private.rotate_invite(p_room);
  return token;
end $$;
create function pe_private.leave_room(p_room uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if not pe_private.is_member(p_room) then raise exception 'Carnet inaccessible'; end if;
  if pe_private.is_owner(p_room) then raise exception 'Le propriétaire ne peut pas quitter son carnet'; end if;
  perform 1 from public.rooms where id=p_room for update;
  update public.room_members set active=false where room_id=p_room and user_id=auth.uid();
end $$;

-- Existing APIs stay available. New exposed wrappers are SECURITY INVOKER only.
create or replace function public.create_room(p_name text) returns jsonb language sql security invoker set search_path='' as $$
  select pe_private.create_room(p_name,p_name)
$$;
create or replace function public.join_room(p_room uuid,p_token text,p_name text) returns boolean language sql security invoker set search_path='' as $$
  select pe_private.join_room(p_room,p_token,p_name)
$$;
create or replace function public.rotate_invite(p_room uuid) returns text language sql security invoker set search_path='' as $$
  select pe_private.rotate_invite(p_room)
$$;
create function public.pe_create_room(p_name text,p_display_name text) returns jsonb language sql security invoker set search_path='' as $$
  select pe_private.create_room(p_name,p_display_name)
$$;
create function public.pe_list_rooms() returns table(room_id uuid,name text,description text,cover_data text,owner_id uuid,role text,display_name text,joined_at timestamptz)
language sql stable security invoker set search_path='' as $$
  select * from pe_private.list_rooms()
$$;
create function public.pe_update_room(p_room uuid,p_name text,p_description text,p_cover_data text) returns void language sql security invoker set search_path='' as $$
  select pe_private.update_room(p_room,p_name,p_description,p_cover_data)
$$;
create function public.pe_set_member_role(p_room uuid,p_member uuid,p_role text) returns void language sql security invoker set search_path='' as $$
  select pe_private.set_member_role(p_room,p_member,p_role)
$$;
create function public.pe_remove_member(p_room uuid,p_member uuid) returns text language sql security invoker set search_path='' as $$
  select pe_private.remove_member(p_room,p_member)
$$;
create function public.pe_leave_room(p_room uuid) returns void language sql security invoker set search_path='' as $$
  select pe_private.leave_room(p_room)
$$;

revoke all on all functions in schema pe_private from public, anon, authenticated;
grant execute on all functions in schema pe_private to authenticated;
revoke all on function public.create_room(text),public.join_room(uuid,text,text),public.rotate_invite(uuid),public.is_room_member(uuid),public.is_room_owner(uuid),
  public.pe_create_room(text,text),public.pe_list_rooms(),public.pe_update_room(uuid,text,text,text),public.pe_set_member_role(uuid,uuid,text),public.pe_remove_member(uuid,uuid),public.pe_leave_room(uuid)
from public, anon, authenticated;
grant execute on function public.create_room(text),public.join_room(uuid,text,text),public.rotate_invite(uuid),public.is_room_member(uuid),public.is_room_owner(uuid),
  public.pe_create_room(text,text),public.pe_list_rooms(),public.pe_update_room(uuid,text,text,text),public.pe_set_member_role(uuid,uuid,text),public.pe_remove_member(uuid,uuid),public.pe_leave_room(uuid)
to authenticated;
notify pgrst,'reload schema';