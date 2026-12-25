-- Preserve legacy RPC signatures but make removal non-destructive and revoke stale links.
create or replace function public.leave_room(p_room uuid) returns boolean language plpgsql security invoker set search_path='' as $$
begin perform pe_private.leave_room(p_room); return true; end $$;
create or replace function public.remove_room_member(p_room uuid,p_user uuid) returns boolean language plpgsql security invoker set search_path='' as $$
begin perform pe_private.remove_member(p_room,p_user); return true; end $$;
revoke all on function public.leave_room(uuid),public.remove_room_member(uuid,uuid) from public,anon,authenticated;
grant execute on function public.leave_room(uuid),public.remove_room_member(uuid,uuid) to authenticated;
notify pgrst,'reload schema';