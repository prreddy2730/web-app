'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { calendarApi } from '@/api/features.api';
import { ENV } from '@/constants/config';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  CalendarSync,
  Copy,
  Check,
  Download,
  ExternalLink,
  Bell,
  Plus,
  Trash2,
  RefreshCw,
  Upload,
  Pencil,
} from 'lucide-react';

export default function CalendarSyncPage() {
  const qc = useQueryClient();
  const { data: syncInfo, isLoading } = useQuery({
    queryKey: ['calendar-sync-info'],
    queryFn: calendarApi.getSyncInfo,
  });

  const [copiedFeed, setCopiedFeed] = useState(false);
  const [icsPaste, setIcsPaste] = useState('');
  const [importedEvents, setImportedEvents] = useState<Array<{ summary: string; start: string; end: string }>>([]);
  const [importing, setImporting] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState('');
  const [notifStatus, setNotifStatus] = useState('');
  const [editingRemId, setEditingRemId] = useState<string | null>(null);
  const [editRemTitle, setEditRemTitle] = useState('');
  const [editRemDate, setEditRemDate] = useState('');

  const fullFeedUrl = syncInfo
    ? `${ENV.BACKEND_URL}${syncInfo.feedPath}`
    : '';
  const googleSubscribeUrl = fullFeedUrl
    ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(fullFeedUrl.replace(/^https?:\/\//i, 'webcal://'))}`
    : '#';

  const handleCopyFeed = async () => {
    if (!fullFeedUrl) return;
    await navigator.clipboard.writeText(fullFeedUrl);
    setCopiedFeed(true);
    setTimeout(() => setCopiedFeed(false), 2000);
  };

  const handleRotate = async () => {
    await calendarApi.rotateToken();
    qc.invalidateQueries({ queryKey: ['calendar-sync-info'] });
  };

  const handleImportIcs = async () => {
    if (!icsPaste.trim()) return;
    setImporting(true);
    try {
      const parsed = await calendarApi.importExternalIcs(icsPaste);
      setImportedEvents(parsed);
    } finally {
      setImporting(false);
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remDate) return;
    await calendarApi.createReminder({
      title: remTitle.trim(),
      reminderType: 'CUSTOM',
      remindAt: new Date(remDate).toISOString(),
      leadMinutes: 30,
    });
    setRemTitle('');
    setRemDate('');
    qc.invalidateQueries({ queryKey: ['calendar-sync-info'] });
  };

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus('Browser notifications not supported in this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('AI Study Planner', {
        body: 'Study & Exam reminders are now active in your browser!',
      });
      setNotifStatus('Browser notifications enabled.');
    } else {
      setNotifStatus('Notification permission declined.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/12 px-3 py-1 text-xs font-semibold text-primary mb-2">
          <CalendarSync size={13} />
          <span>2-Way Calendar Sync &amp; Study Reminders</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
          Google Calendar &amp; .ics Live Sync
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Subscribe your live study timetable &amp; exam alerts in Google Calendar, import external busy blocks, and manage reminders.
        </p>
      </div>

      {/* Live Feed Card */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              Private Live .ics Subscription Feed
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Includes {syncInfo?.activeSlotsCount ?? 0} study blocks &amp; {syncInfo?.upcomingExamsCount ?? 0} upcoming exams with 24h/2h alarms.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={googleSubscribeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 no-underline"
            >
              <ExternalLink size={13} />
              <span>Subscribe in Google Calendar</span>
            </a>
            <a
              href="/api/calendar/export.ics"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-primary/10 no-underline"
            >
              <Download size={13} />
              <span>Download .ics</span>
            </a>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            readOnly
            value={isLoading ? 'Loading feed URL...' : fullFeedUrl}
            aria-label="Calendar feed URL"
            className="flex-1 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-xs text-foreground font-mono"
          />
          <Button variant="outline" size="sm" onClick={handleCopyFeed}>
            {copiedFeed ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
            <span>{copiedFeed ? 'Copied' : 'Copy Feed URL'}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleRotate}>
            <RefreshCw size={14} />
            <span>Rotate Token</span>
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1-Click Google Calendar Events */}
        <Card className="p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-foreground">
            Quick Add to Google Calendar
          </h2>
          {!syncInfo?.upcomingGoogleEvents?.length ? (
            <p className="text-xs text-muted-foreground">
              Generate a timetable or add upcoming exams to see 1-click Google Calendar event buttons here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {syncInfo.upcomingGoogleEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground truncate">{ev.title}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {ev.type} • {ev.startLabel}
                    </div>
                  </div>
                  <a
                    href={ev.googleCalendarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1.5 text-[11px] font-semibold text-primary hover:bg-primary/20 no-underline"
                  >
                    + Google Cal
                  </a>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Study Reminders */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-foreground flex items-center gap-2">
              <Bell size={17} className="text-primary" />
              <span>Study Reminders</span>
            </h2>
            <Button variant="outline" size="sm" onClick={handleEnableBrowserAlerts}>
              Enable Alerts
            </Button>
          </div>
          {notifStatus && <p className="text-xs text-primary font-medium">{notifStatus}</p>}

          <form onSubmit={handleCreateReminder} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              placeholder="Reminder title (e.g., Revise Trees)"
              className="flex-1 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-xs text-foreground"
            />
            <input
              type="datetime-local"
              value={remDate}
              onChange={(e) => setRemDate(e.target.value)}
              aria-label="Reminder date and time"
              className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-xs text-foreground"
            />
            <Button type="submit" size="sm">
              <Plus size={14} />
              <span>Add</span>
            </Button>
          </form>

          <div className="space-y-2">
            {(syncInfo?.reminders ?? []).map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-xs space-y-2"
              >
                {editingRemId === r.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editRemTitle}
                      onChange={(e) => setEditRemTitle(e.target.value)}
                      aria-label="Edit reminder title"
                      className="flex-1 min-w-[140px] rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2.5 py-1 text-xs text-foreground"
                    />
                    <input
                      type="datetime-local"
                      value={editRemDate}
                      onChange={(e) => setEditRemDate(e.target.value)}
                      aria-label="Edit reminder time"
                      className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2 py-1 text-xs text-foreground"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!editRemTitle.trim()) return;
                        await calendarApi.updateReminder(r.id, {
                          title: editRemTitle.trim(),
                          remindAt: editRemDate ? new Date(editRemDate).toISOString() : undefined,
                        });
                        setEditingRemId(null);
                        qc.invalidateQueries({ queryKey: ['calendar-sync-info'] });
                      }}
                      className="rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingRemId(null)}
                      className="rounded-lg border border-[var(--glass-border)] px-2.5 py-1 text-xs text-muted-foreground cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className={`font-semibold truncate ${r.isEnabled === false ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                        {r.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {new Date(r.remindAt).toLocaleString()} {r.isEnabled === false ? '• Paused' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await calendarApi.updateReminder(r.id, { isEnabled: r.isEnabled === false });
                          qc.invalidateQueries({ queryKey: ['calendar-sync-info'] });
                        }}
                        className="rounded-md border border-[var(--glass-border)] px-2 py-0.5 text-[10px] font-semibold text-foreground hover:bg-primary/10 cursor-pointer"
                      >
                        {r.isEnabled === false ? 'Enable' : 'Pause'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRemId(r.id);
                          setEditRemTitle(r.title);
                          setEditRemDate(r.remindAt ? new Date(r.remindAt).toISOString().slice(0, 16) : '');
                        }}
                        aria-label={`Edit reminder ${r.title}`}
                        className="text-muted-foreground hover:text-primary p-1 cursor-pointer"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await calendarApi.deleteReminder(r.id);
                          qc.invalidateQueries({ queryKey: ['calendar-sync-info'] });
                        }}
                        aria-label="Delete reminder"
                        className="text-muted-foreground hover:text-red-500 p-1 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 2-Way Inbound .ics Busy Event Checker */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Upload size={16} className="text-primary" />
          <h2 className="font-display text-base font-semibold text-foreground">
            Import Google Calendar .ics (2-Way Busy Check)
          </h2>
        </div>
        <textarea
          rows={3}
          value={icsPaste}
          onChange={(e) => setIcsPaste(e.target.value)}
          placeholder="Paste .ics content exported from Google Calendar to preview busy events before generating your study schedule..."
          className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3 text-xs text-foreground font-mono"
        />
        <div className="flex items-center gap-3">
          <Button size="sm" loading={importing} onClick={handleImportIcs}>
            Parse External Calendar Events
          </Button>
          {importedEvents.length > 0 && (
            <span className="text-xs font-semibold text-primary">
              Detected {importedEvents.length} external event(s)
            </span>
          )}
        </div>
        {importedEvents.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2">
            {importedEvents.map((ev, i) => (
              <div key={i} className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-2.5 text-xs">
                <div className="font-semibold text-foreground truncate">{ev.summary}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">{ev.start}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
