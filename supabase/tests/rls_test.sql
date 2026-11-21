\set ON_ERROR_STOP on
grant usage on schema public, auth to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
grant execute on function auth.uid() to authenticated;

insert into auth.users values ('11111111-1111-1111-1111-111111111111','a@x.com'),('22222222-2222-2222-2222-222222222222','b@x.com');
select count(*) = 2 as profiles_auto_created from profiles;

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into resumes (id,user_id,raw_text) values ('aaaaaaaa-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','resume A');
insert into applications (id,user_id,kind,company_name,job_title,experience_level,resume_id)
  values ('bbbbbbbb-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','company','Swiggy','Operations Manager','fresher','aaaaaaaa-0000-0000-0000-000000000001');
insert into interview_sessions (id,user_id,application_id,interview_type,difficulty,config)
  values ('cccccccc-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','bbbbbbbb-0000-0000-0000-000000000001','full','moderate','{}');
insert into competency_scores (user_id,session_id,application_id,competency,score,created_at)
  values ('11111111-1111-1111-1111-111111111111','cccccccc-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000001','Problem Solving',5, now()-interval '1 day');

-- user B
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select count(*) = 0 as b_cannot_see_a_resumes from resumes;
select count(*) = 0 as b_cannot_see_a_apps from applications;
update applications set notes='hacked'; -- affects 0 rows silently
do $$ begin
  begin
    insert into resumes (user_id,raw_text) values ('11111111-1111-1111-1111-111111111111','spoof');
    raise exception 'FAIL: B inserted as A';
  exception when insufficient_privilege then raise notice 'PASS: B cannot insert rows owned by A'; end;
  begin
    insert into applications (user_id,kind,job_title,experience_level,resume_id)
      values ('22222222-2222-2222-2222-222222222222','general','Analyst','fresher','aaaaaaaa-0000-0000-0000-000000000001');
    raise exception 'FAIL: B linked A''s resume';
  exception when foreign_key_violation then raise notice 'PASS: B cannot link A''s resume (composite FK)'; end;
  begin
    delete from usage_events; -- no delete policy
  end;
end $$;
insert into usage_events (user_id,kind) values ('22222222-2222-2222-2222-222222222222','turn');
delete from usage_events; select count(*) = 1 as usage_events_not_deletable from usage_events;

-- back to A: verify untouched + progress view
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select notes is null as a_row_not_modified_by_b from applications;
insert into competency_scores (user_id,session_id,application_id,competency,score)
  values ('11111111-1111-1111-1111-111111111111','cccccccc-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000001','Communication',7);
select competency, previous_score, latest_score from competency_progress order by competency;
-- cascade delete: removing the application removes sessions + scores
delete from applications;
select (select count(*) from interview_sessions)=0 and (select count(*) from competency_scores)=0 as cascade_delete_ok;
reset role;
