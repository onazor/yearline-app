"use client";

import { useState } from "react";
import { deleteJob, saveJob } from "@/app/profile/actions";
import { fullDate } from "@/lib/format";
import { yearOf } from "@/lib/progress";
import type { jobs } from "@/lib/schema";
import { ErrorText } from "./ErrorText";
import { CheckIcon, PlusIcon } from "./Icon";
import { useSave } from "./useSave";

export type Job = typeof jobs.$inferSelect;

function JobForm({ job, onClose }: { job?: Job; onClose: () => void }) {
  const { error, pending, save } = useSave();
  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(() => saveJob(job?.id ?? null, form), onClose);
  }

  return (
    <form onSubmit={submit} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} aria-label={job ? `Edit ${job.title}` : "New job"} className="relative z-2 my-1.5 bg-sidebar p-3">
      <div className="flex flex-wrap items-start gap-3">
        <label className="label flex-1 basis-60">Job<input name="title" required autoFocus maxLength={100} defaultValue={job?.title} autoComplete="off" placeholder="Data scientist, remote" className="field mt-1 text-ink placeholder:text-muted" /></label>
        <label className="label flex-1 basis-36 sm:max-w-44">Start<input name="startDate" type="date" required defaultValue={job?.startDate} className="field mt-1 text-ink" /></label>
        <label className="label flex-1 basis-36 sm:max-w-44">End, or planned end<input name="endDate" type="date" defaultValue={job?.endDate ?? ""} className="field mt-1 text-ink" /></label>
      </div>
      <p className="mt-2 text-sm text-muted">Leave the end empty if there is no end date.</p>
      <ErrorText>{error}</ErrorText>
      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={pending} className="button button-primary">{job ? <CheckIcon /> : <PlusIcon />}{job ? "Save job" : "Add job"}</button>
        <button type="button" onClick={onClose} className="text-button">Cancel</button>
        {job && <button type="button" disabled={pending} onClick={() => save(() => deleteJob(job.id), onClose)} className="text-button ml-auto">Delete job</button>}
      </div>
    </form>
  );
}

// the career as lines through the years. A line is solid up to today, and dashed for the part that is only a plan
export function CareerLine({ jobs, now }: { jobs: Job[]; now: string }) {
  // the id of the open job, 0 for a new one, and the one that was closed last gets the focus back
  const [open, setOpen] = useState<number | null>(null);
  const [closed, setClosed] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  function close() { setClosed(open); setOpen(null); }

  const shown = all ? jobs : jobs.slice(-5);
  const firstYear = Math.min(yearOf(now), ...shown.map((j) => yearOf(j.startDate)));
  // a job without an end date goes on until the end of next year
  const lastYear = Math.max(yearOf(now), ...shown.map((j) => (j.endDate ? yearOf(j.endDate) : Math.max(yearOf(now), yearOf(j.startDate)) + 1)));
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
  const [from, to] = [Date.parse(`${firstYear}-01-01`), Date.parse(`${lastYear + 1}-01-01`)];
  // where a date is on the line, from 0 to 100
  const place = (date: string) => ((Date.parse(date) - from) / (to - from)) * 100;
  const today = place(now);
  // with many years, only some have their number
  const [onPhone, onLaptop] = [Math.ceil(years.length / 6), Math.ceil(years.length / 14)];

  return (
    <section aria-label="Career" className={jobs.length ? "mt-4" : "mt-1"}>
      {shown.length > 0 && (
        <div className="relative">
          <div aria-hidden>
            <p className="relative h-5 text-xs font-semibold"><span style={{ left: `${today}%` }} className={`absolute ${today > 90 ? "-translate-x-full" : today < 10 ? "" : "-translate-x-1/2"}`}>Today</span></p>
            <div className="flex h-5 border-b border-control-border text-xs text-muted">
              {years.map((year, i) => <span key={year} className="min-w-0 flex-1 border-l border-control-border pl-1.5"><span className={`${i % onPhone ? "max-sm:hidden" : ""} ${i % onLaptop ? "sm:hidden" : ""}`}>{year}</span></span>)}
            </div>
            <span style={{ left: `${today}%` }} className="pointer-events-none absolute top-5 bottom-0 w-0.5 -translate-x-1/2 bg-accent" />
          </div>
          <ul className="pt-1">
            {shown.map((job) => {
              const [start, end] = [place(job.startDate), job.endDate ? place(job.endDate) : 100];
              const isOver = !!job.endDate && job.endDate < now;
              // the name of a finished job ends before today, and the name of one that just started is after it, so the blue line does not cross them
              const [nameStart, nameEnd] = [!isOver && start < today && today - start < 35 ? today + 0.5 : start, isOver ? end : 100];
              return (
                <li key={job.id}>
                  {open === job.id ? <JobForm job={job} onClose={close} /> : (
                    <button onClick={() => setOpen(job.id)} autoFocus={closed === job.id} title="Change this job" className="group block min-h-11 w-full cursor-pointer text-left text-sm desk:min-h-9">
                      {/* the name moves further left when it needs the space */}
                      <span style={{ width: `${nameEnd}%` }} className="flex max-w-full min-w-fit"><span aria-hidden style={{ width: `${(nameStart / nameEnd) * 100 || 0}%` }} /><span className="relative z-1 max-w-full shrink-0 bg-paper pr-1.5 wrap-anywhere"><span className="font-medium group-hover:underline">{job.title}</span><span className="sr-only">, </span> <span className="text-xs text-muted">{fullDate(job.startDate)} {job.endDate ? `to ${fullDate(job.endDate)}` : "on, no end date"}</span></span></span>
                      <span aria-hidden className="relative mt-1 block h-1">
                        {start < today && <span style={{ left: `${start}%`, width: `${Math.min(end, today) - start}%` }} className={`absolute h-1 min-w-1 ${isOver ? "bg-muted/60" : "bg-ink"}`} />}
                        {end > today && <span style={{ left: `${Math.max(start, today)}%`, right: `${100 - end}%` }} className="absolute top-px border-t-3 border-dashed border-ink" />}
                      </span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {open === 0 ? <JobForm onClose={close} /> : (
        <div className="flex flex-wrap gap-x-2">
          <button onClick={() => setOpen(0)} autoFocus={closed === 0} className="text-button -ml-2 inline-flex items-center gap-2 [--icon:currentColor]"><PlusIcon />{jobs.length ? "Add job" : "Add your career"}</button>
          {jobs.length > 5 && <button onClick={() => setAll(!all)} aria-expanded={all} className="text-button">{all ? "Show less" : `Show ${jobs.length - 5} earlier`}</button>}
        </div>
      )}
    </section>
  );
}
