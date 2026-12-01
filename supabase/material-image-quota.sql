create table public.next_material_image_days (
  device_hash text not null,
  quota_day date not null,
  used integer not null default 0 check (used between 0 and 3),
  primary key (device_hash, quota_day)
);
create table public.next_material_image_requests (
  request_id uuid primary key,
  device_hash text not null,
  quota_day date not null,
  released boolean not null default false
);
alter table public.next_material_image_days enable row level security;
alter table public.next_material_image_requests enable row level security;
revoke all on public.next_material_image_days, public.next_material_image_requests from public, anon, authenticated;
grant select, insert, update, delete on public.next_material_image_days, public.next_material_image_requests to service_role;

create function public.next_material_image_quota(p_action text, p_device text, p_request uuid default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_day date := (now() at time zone 'Asia/Seoul')::date;
  v_used integer := 0;
  v_allowed boolean := true;
  v_request public.next_material_image_requests%rowtype;
begin
  if p_device !~ '^[a-f0-9]{64}$' or p_device is null or p_action not in ('status','reserve','release') or p_action is null then
    raise exception 'Invalid quota request';
  end if;
  if p_action = 'release' then
    select * into v_request from public.next_material_image_requests where request_id = p_request and device_hash = p_device;
    if found then v_day := v_request.quota_day; end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_device || v_day::text, 0));
  select used into v_used from public.next_material_image_days where device_hash = p_device and quota_day = v_day;
  v_used := coalesce(v_used, 0);
  if p_action = 'reserve' then
    if p_request is null then raise exception 'Request ID required'; end if;
    select * into v_request from public.next_material_image_requests where request_id = p_request;
    if found then
      if v_request.device_hash <> p_device or v_request.quota_day <> v_day then raise exception 'Invalid reservation'; end if;
      v_allowed := not v_request.released;
    elsif v_used >= 3 then
      v_allowed := false;
    else
      insert into public.next_material_image_requests(request_id, device_hash, quota_day) values (p_request, p_device, v_day);
      insert into public.next_material_image_days(device_hash, quota_day, used) values (p_device, v_day, 1)
      on conflict (device_hash, quota_day) do update set used = public.next_material_image_days.used + 1;
      v_used := v_used + 1;
    end if;
  elsif p_action = 'release' then
    update public.next_material_image_requests set released = true
    where request_id = p_request and device_hash = p_device and released = false;
    if found then
      update public.next_material_image_days set used = greatest(used - 1, 0) where device_hash = p_device and quota_day = v_day;
    end if;
    v_day := (now() at time zone 'Asia/Seoul')::date;
    select used into v_used from public.next_material_image_days where device_hash = p_device and quota_day = v_day;
    v_used := coalesce(v_used, 0);
  end if;
  return jsonb_build_object('used', v_used, 'limit', 3, 'allowed', v_allowed,
    'resetAt', ((v_day + 1)::timestamp at time zone 'Asia/Seoul'));
end;
$$;
revoke all on function public.next_material_image_quota(text, text, uuid) from public, anon, authenticated;
grant execute on function public.next_material_image_quota(text, text, uuid) to service_role;
