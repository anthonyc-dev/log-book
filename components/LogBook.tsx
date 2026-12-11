'use client';

import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Clock,
  Play,
  Square,
  Download,
  CalendarDays,
  Activity,
  FileText,
  Sun,
  Sunset,
  Timer,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText as FileTextIcon,
  Printer,
  Pencil,
  Search,
  X,
  TriangleAlert,
} from 'lucide-react';
import { DeleteAllDialog } from '@/components/delete-all-dialog';
import { DeleteRecordDialog } from '@/components/delete-record-dialog';
import { cn } from '@/lib/utils';
import { downloadPdfFromHtml, pdfFilename } from '@/lib/pdf-download';
import { format } from 'date-fns';

// ─── Types ──────────────────────────────────────────────────────────────────
interface LogEntry {
  id: number;
  date: string;
  timeIn: string | null;
  timeOut: string | null;
  task: string | null;
  pmTimeIn: string | null;
  pmTimeOut: string | null;
  pmTask: string | null;
  totalHours: string | null;
  status: string;
  createdAt: string;
}

type ActiveSession = {
  id: number;
  timeIn: string;
  isAfternoon: boolean;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
const PH_TIMEZONE = 'Asia/Manila';
const DRAFT_KEY = 'logbook:task-draft';

function toLocalDateTimeString(ts: string | null): string {
  if (!ts) return '';
  const date = new Date(ts);
  // Use Intl to get Philippines local time
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: PH_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const getPart = (type: string) => parts.find(p => p.type === type)?.value || '';
  return `${getPart('year')}-${getPart('month')}-${getPart('day')}T${getPart('hour')}:${getPart('minute')}`;
}

function fmtTime(ts: string | null) {
  if (!ts) return '—';
  return new Date(ts).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: PH_TIMEZONE,
  });
}

function fmtDuration(start: string | null, end: string | null, live: Date) {
  if (!start) return '—';
  const s = new Date(start);
  const e = end ? new Date(end) : live;
  const diff = Math.max(0, Math.floor((e.getTime() - s.getTime()) / 1000));
  const h = Math.floor(diff / 3600).toString().padStart(2, '0');
  const m = Math.floor((diff % 3600) / 60).toString().padStart(2, '0');
  const sec = (diff % 60).toString().padStart(2, '0');
  return `${h}:${m}:${sec}`;
}

function getDayLabel(dateStr: string) {
  const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return days[new Date(dateStr + 'T00:00:00').getDay()];
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function LogBook() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [task, setTask] = useState('');
  const [query, setQuery] = useState('');

  // Restore an unsent task description so a refresh or closed tab doesn't lose it.
  useEffect(() => {
    setTask(localStorage.getItem(DRAFT_KEY) ?? '');
  }, []);
  const updateTask = (value: string) => {
    setTask(value);
    localStorage.setItem(DRAFT_KEY, value);
  };
  const [currentTime, setCurrentTime] = useState(new Date());
  const [expandedLog, setExpandedLog] = useState<number | null>(null);
  const [exportLoading, setExportLoading] = useState(false);

  // Date range for export
  const [dateRange, setDateRange] = useState<{
    from: Date | undefined;
    to: Date | undefined;
  }>({
    from: undefined,
    to: undefined,
  });

  // Date filter for the displayed log list (search-style)
  const [filterRange, setFilterRange] = useState<{
    from: Date | undefined;
    to: Date | undefined;
  }>({
    from: undefined,
    to: undefined,
  });

  // Export modal state
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportType, setExportType] = useState<'excel' | 'pdf' | 'ot-pdf'>('excel');
  const [exportAction, setExportAction] = useState<'download' | 'print'>('download');

  // Edit/Delete modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<LogEntry | null>(null);
  const [editForm, setEditForm] = useState({
    date: '',
    timeIn: '',
    timeOut: '',
    task: '',
    pmTimeIn: '',
    pmTimeOut: '',
    pmTask: '',
  });

  // Live clock
  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchLogs = useCallback(async () => {
    try {
      const [logsRes, activeRes] = await Promise.all([
        axios.get<LogEntry[]>('/api/logbook'),
        axios.get<LogEntry | null>('/api/logbook/time-in'),
      ]);

      setLogs(logsRes.data || []);

      const rec = activeRes.data;
      if (rec) {
        const isAfternoon = !!rec.pmTimeIn && !rec.pmTimeOut;
        const timeIn = isAfternoon ? rec.pmTimeIn! : rec.timeIn!;
        setActiveSession({ id: rec.id, timeIn, isAfternoon });
      } else {
        setActiveSession(null);
      }
    } catch (err) {
      console.error('Failed to fetch logs:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // ── Actions ────────────────────────────────────────────────────────────────
  const handleTimeIn = async () => {
    setActionLoading(true);
    try {
      const now = new Date();
      const isPM = now.getHours() >= 12;
      const session: 'morning' | 'afternoon' = isPM ? 'afternoon' : 'morning';

      const res = await axios.post<LogEntry>('/api/logbook/time-in', { session });
      const timeIn = session === 'afternoon' ? res.data.pmTimeIn! : res.data.timeIn!;
      setActiveSession({ id: res.data.id, timeIn, isAfternoon: isPM });
      fetchLogs();
    } catch (err) {
      console.error('Time in failed:', (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleTimeOut = async () => {
    if (!activeSession) return;
    if (!task.trim()) {
      toast.warning('Please enter a task description before logging out.');
      return;
    }
    setActionLoading(true);
    try {
      await axios.post('/api/logbook/time-out', {
        id: activeSession.id,
        task,
        session: activeSession.isAfternoon ? 'afternoon' : 'morning',
      });
      setActiveSession(null);
      setTask('');
      localStorage.removeItem(DRAFT_KEY);
      fetchLogs();
      toast.success('Time out recorded successfully!');
    } catch (err) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to record time out';
      toast.error(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const handleExportExcel = async () => {
    setExportLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateRange.from) params.append('startDate', format(dateRange.from, 'yyyy-MM-dd'));
      if (dateRange.to) params.append('endDate', format(dateRange.to, 'yyyy-MM-dd'));

      const res = await axios.get(`/api/logbook/export?${params.toString()}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', 'logbook.xlsx');
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast.success('Excel exported successfully!');
    } catch (err) {
      console.error('Export failed:', err);
      toast.error('Failed to export Excel');
    } finally {
      setExportLoading(false);
    }
  };

  const handlePrintPDF = async () => {
    setExportLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateRange.from) params.append('startDate', format(dateRange.from, 'yyyy-MM-dd'));
      if (dateRange.to) params.append('endDate', format(dateRange.to, 'yyyy-MM-dd'));
      if (exportType === 'ot-pdf') params.append('type', 'ot');

      const res = await axios.get(`/api/logbook/export-pdf?${params.toString()}`, { responseType: 'text' });
      const htmlContent = res.data;

      if (!htmlContent || htmlContent.trim() === '') {
        toast.error('No data to print');
        return;
      }

      const printWindow = window.open('', '_blank', 'width=1200,height=800');
      if (!printWindow) {
        toast.error('Please allow popups to print');
        return;
      }

      printWindow.document.write(htmlContent);
      printWindow.document.close();

      printWindow.onload = () => {
        toast.success('Click Print button or press Ctrl+P to print');
      };

    } catch (err) {
      console.error('Print PDF failed:', err);
      toast.error('Failed to print PDF');
    } finally {
      setExportLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    setExportLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateRange.from) params.append('startDate', format(dateRange.from, 'yyyy-MM-dd'));
      if (dateRange.to) params.append('endDate', format(dateRange.to, 'yyyy-MM-dd'));
      if (exportType === 'ot-pdf') params.append('type', 'ot');

      const res = await axios.get(`/api/logbook/export-pdf?${params.toString()}`, { responseType: 'text' });
      const htmlContent = res.data;

      if (!htmlContent || htmlContent.trim() === '') {
        toast.error('No data to download');
        return;
      }

      await downloadPdfFromHtml(htmlContent, pdfFilename(exportType === 'ot-pdf' ? 'overtime-logbook' : 'daily-logbook'));

      toast.success('PDF downloaded successfully!');
    } catch (err) {
      console.error('Download PDF failed:', err);
      toast.error('Failed to download PDF');
    } finally {
      setExportLoading(false);
    }
  };

  const handleExportConfirm = () => {
    if (exportType === 'excel') {
      handleExportExcel();
    } else if (exportAction === 'print') {
      handlePrintPDF();
    } else {
      handleDownloadPDF();
    }
    setExportModalOpen(false);
  };

  const openExportModal = (type: 'excel' | 'pdf' | 'ot-pdf') => {
    setExportType(type);
    if (type === 'excel') {
      // For Excel, show modal for date range selection
      setExportAction('download');
    }
    setExportModalOpen(true);
  };

  // Edit/Delete handlers
  const openEditModal = (log: LogEntry) => {
    setEditingLog(log);
    setEditForm({
      date: log.date,
      timeIn: toLocalDateTimeString(log.timeIn),
      timeOut: toLocalDateTimeString(log.timeOut),
      task: log.task || '',
      pmTimeIn: toLocalDateTimeString(log.pmTimeIn),
      pmTimeOut: toLocalDateTimeString(log.pmTimeOut),
      pmTask: log.pmTask || '',
    });
    setEditModalOpen(true);
  };

  const handleEditSave = async () => {
    if (!editingLog) return;
    setActionLoading(true);
    try {
      await axios.patch(`/api/logbook/${editingLog.id}`, {
        date: editForm.date,
        timeIn: editForm.timeIn || null,
        timeOut: editForm.timeOut || null,
        task: editForm.task || null,
        pmTimeIn: editForm.pmTimeIn || null,
        pmTimeOut: editForm.pmTimeOut || null,
        pmTask: editForm.pmTask || null,
      });
      toast.success('Record updated successfully!');
      setEditModalOpen(false);
      fetchLogs();
    } catch (err) {
      console.error('Update failed:', err);
      toast.error('Failed to update record');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!editingLog) return;
    setActionLoading(true);
    try {
      await axios.delete(`/api/logbook/${editingLog.id}`);
      toast.success('Record deleted successfully!');
      setEditModalOpen(false);
      fetchLogs();
    } catch (err) {
      console.error('Delete failed:', err);
      toast.error('Failed to delete record');
    } finally {
      setActionLoading(false);
    }
  };

  // ── Derived ────────────────────────────────────────────────────────────────
  const canStartAfternoon = (log: LogEntry) =>
    log.timeIn && log.timeOut && !log.pmTimeIn;

  const todayStr = new Date().toLocaleString('en-CA', { timeZone: PH_TIMEZONE });
  const todayDate = todayStr.split('T')[0];
  const _todayLog = logs.find((l) => l.date === todayDate);

  // Get dates that have logs for calendar indicators
  const _datesWithLogs = logs
    .filter(log => log.timeIn || log.pmTimeIn)
    .map(log => new Date(log.date));

  // Apply date-range filter to logs list (search-style filtering)
  const filterFromStr = filterRange.from ? format(filterRange.from, 'yyyy-MM-dd') : null;
  const filterToStr = filterRange.to ? format(filterRange.to, 'yyyy-MM-dd') : null;
  const needle = query.trim().toLowerCase();
  const isFilterActive = !!(filterFromStr || filterToStr || needle);
  const filteredLogs = logs.filter((log) => {
    if (filterFromStr && log.date < filterFromStr) return false;
    if (filterToStr && log.date > filterToStr) return false;
    if (needle && ![log.task, log.pmTask].some((v) => v?.toLowerCase().includes(needle))) return false;
    return true;
  });

  const clearFilter = () => {
    setFilterRange({ from: undefined, to: undefined });
    setQuery('');
  };

  // A session clocked in on an earlier day almost always means a forgotten time out.
  const sessionDay = activeSession
    ? new Date(activeSession.timeIn).toLocaleDateString('en-CA', { timeZone: PH_TIMEZONE })
    : null;
  const todayDay = currentTime.toLocaleDateString('en-CA', { timeZone: PH_TIMEZONE });
  const isStaleSession = !!sessionDay && sessionDay < todayDay;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full">
      {/* ── LEFT PANEL ── */}
      <div className="lg:w-80 space-y-4 shrink-0">

        {/* Session clock card */}
        <Card className="bg-zinc-900/80 border-zinc-800 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Timer className="h-4 w-4 text-brand" />
            <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
              Session Control
            </span>
          </div>

          {/* Clock indicator */}
          <div className="flex flex-col items-center gap-4">
            <div className={cn(
              'relative w-28 h-28 rounded-full flex flex-col items-center justify-center transition-all duration-500',
              activeSession
                ? !activeSession.isAfternoon
                  ? 'bg-primary/20 border-2 border-primary shadow-[0_0_30px_rgba(179,222,0,0.3)]'
                  : 'bg-indigo-500/20 border-2 border-indigo-500 shadow-[0_0_30px_rgba(99,102,241,0.3)]'
                : 'bg-zinc-800/50 border-2 border-zinc-700'
            )}>
              {actionLoading ? (
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary border-t-transparent" />
              ) : activeSession ? (
                <>
                  {!activeSession.isAfternoon
                    ? <Sun className="h-8 w-8 text-brand" />
                    : <Sunset className="h-8 w-8 text-indigo-400" />
                  }
                  <span className="text-[9px] font-mono text-zinc-400 uppercase mt-1">
                    {!activeSession.isAfternoon ? 'Morning' : 'Afternoon'}
                  </span>
                </>
              ) : (
                <Play className="h-10 w-10 text-zinc-400 ml-1" />
              )}
            </div>

            <div className="text-center">
              <p className={cn(
                'text-sm font-bold tracking-wide',
                activeSession
                  ? !activeSession.isAfternoon ? 'text-brand' : 'text-indigo-400'
                  : 'text-zinc-400'
              )}>
                {activeSession
                  ? `${!activeSession.isAfternoon ? 'MORNING' : 'AFTERNOON'} ACTIVE`
                  : 'NOT LOGGED IN'}
              </p>
              {activeSession && (
                <p className="text-xs font-mono text-zinc-500 mt-1">
                  {fmtDuration(activeSession.timeIn, null, currentTime)}
                </p>
              )}
              {isStaleSession && (
                <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-left text-xs text-red-400">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>
                    You&apos;ve been clocked in since {format(new Date(activeSession!.timeIn), 'EEE, MMM d')}. Forgot to time out?
                    Time out now, then fix the time with the edit button on that entry.
                  </span>
                </div>
              )}
            </div>

            {/* Buttons */}
            {activeSession ? (
              <Button
                id="btn-time-out"
                onClick={handleTimeOut}
                disabled={actionLoading}
                className="w-full h-12 rounded-full font-mono font-semibold tracking-[0.2em] bg-secondary text-secondary-foreground hover:opacity-90"
              >
                <Square className="h-4 w-4 mr-2" />
                TIME OUT
              </Button>
            ) : (
              <Button
                id="btn-time-in"
                onClick={handleTimeIn}
                disabled={actionLoading}
                className="w-full h-12 rounded-full font-mono font-semibold tracking-[0.2em] bg-primary hover:bg-primary-strong text-primary-foreground glow-primary"
              >
                <Play className="h-4 w-4 mr-2" />
                TIME IN
              </Button>
            )}
          </div>
        </Card>

        {/* Task input – visible only during active session */}
        {activeSession && (
          <Card className="bg-zinc-900/80 border-zinc-800 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-brand" />
              <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
                {activeSession.isAfternoon ? 'Afternoon' : 'Morning'} Task
              </span>
            </div>
            <Textarea
              id="task-input"
              value={task}
              onChange={(e) => updateTask(e.target.value)}
              placeholder="e.g. BSRS MONITORING (HSK 2B, BPP, FBS 2B, CVG 2B)"
              className="bg-zinc-800/50 border-zinc-700 text-zinc-100 placeholder:text-zinc-500 focus:border-primary focus:ring-primary/20 min-h-[80px] resize-none text-sm"
            />
            <p className="text-[10px] text-zinc-600 font-mono">
              Will be saved when you Time Out
            </p>
          </Card>
        )}

        {/* Export */}
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center justify-center w-full h-11 px-4 font-medium tracking-wide bg-zinc-900/80 border border-zinc-800 text-zinc-400 rounded-full hover:bg-zinc-800 hover:text-brand transition-all disabled:opacity-50 disabled:pointer-events-none">
            <Download className="h-4 w-4 mr-2" />
            {exportLoading ? 'Exporting…' : 'Export'}
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-40 bg-zinc-900 border-zinc-800">
            <DropdownMenuItem
              onClick={() => openExportModal('excel')}
              className="text-zinc-300 hover:bg-zinc-800 hover:text-brand cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              Excel
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => openExportModal('pdf')}
              className="text-zinc-300 hover:bg-zinc-800 hover:text-brand cursor-pointer"
            >
              <FileTextIcon className="h-4 w-4 mr-2" />
              PDF (HTML)
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => openExportModal('ot-pdf')}
              className="text-zinc-300 hover:bg-zinc-800 hover:text-brand cursor-pointer"
            >
              <FileTextIcon className="h-4 w-4 mr-2" />
              Overtime PDF
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* ── RIGHT PANEL – Log list ── */}
      <Card className="flex-1 bg-zinc-900/80 border-zinc-800 overflow-hidden">
        <div className="p-4 border-b border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-brand" />
              <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
                Log Book
              </span>
            </div>
            <div className="flex items-center gap-2">
            <DeleteAllDialog endpoint="/api/logbook" label="daily" count={logs.length} onDeleted={fetchLogs} />
            <Badge variant="outline" className="border-zinc-700 text-zinc-500">
              {isFilterActive
                ? `${filteredLogs.length} / ${logs.length} entries`
                : `${logs.length} entries`}
            </Badge>
            </div>
          </div>

          {/* Task text search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" aria-hidden />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tasks…"
              aria-label="Search tasks"
              className="h-9 rounded-full bg-zinc-800/60 border-zinc-700 pl-9 text-xs text-zinc-200"
            />
          </div>

          {/* Date range filter (search) */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-2">
            <div className="flex items-center gap-2 text-zinc-500 sm:pb-2">
              <Search className="h-3.5 w-3.5 text-brand" />
              <span className="text-[10px] font-mono uppercase tracking-widest">Filter</span>
            </div>
            <div className="flex-1 grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] text-zinc-500 uppercase tracking-wider">Start Date</label>
                <Input
                  type="date"
                  value={filterRange.from ? format(filterRange.from, 'yyyy-MM-dd') : ''}
                  max={filterRange.to ? format(filterRange.to, 'yyyy-MM-dd') : undefined}
                  onChange={(e) =>
                    setFilterRange({
                      ...filterRange,
                      from: e.target.value ? new Date(e.target.value) : undefined,
                    })
                  }
                  className="h-9 bg-zinc-800/60 border-zinc-700 text-zinc-200 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-zinc-500 uppercase tracking-wider">End Date</label>
                <Input
                  type="date"
                  value={filterRange.to ? format(filterRange.to, 'yyyy-MM-dd') : ''}
                  min={filterRange.from ? format(filterRange.from, 'yyyy-MM-dd') : undefined}
                  onChange={(e) =>
                    setFilterRange({
                      ...filterRange,
                      to: e.target.value ? new Date(e.target.value) : undefined,
                    })
                  }
                  className="h-9 bg-zinc-800/60 border-zinc-700 text-zinc-200 text-xs"
                />
              </div>
            </div>
            {isFilterActive && (
              <Button
                variant="outline"
                onClick={clearFilter}
                className="h-9 bg-zinc-800/60 border-zinc-700 text-zinc-300 hover:bg-zinc-700 hover:text-brand text-xs"
              >
                <X className="h-3.5 w-3.5 mr-1" />
                Clear
              </Button>
            )}
          </div>
        </div>

        <ScrollArea className="h-[calc(100vh-280px)] min-h-[400px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 text-zinc-500">
              <div className="animate-spin rounded-full h-8 w-8 border border-zinc-700 border-t-primary mb-3" />
              <span className="text-xs tracking-wider">Loading…</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-zinc-600">
              <CalendarDays className="h-12 w-12 mb-3 opacity-30" />
              <span className="text-sm">No log entries yet</span>
              <span className="text-xs text-zinc-600 mt-1">Time in to start tracking</span>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-zinc-600">
              <Search className="h-12 w-12 mb-3 opacity-30" />
              <span className="text-sm">No entries match your filters</span>
              <button
                onClick={clearFilter}
                className="text-xs text-brand hover:text-brand mt-2 underline-offset-2 hover:underline"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <div className="p-4 space-y-3">
              {filteredLogs.map((log, index) => {
                const isExpanded = expandedLog === log.id;
                const isActive = log.status === 'active';

                return (
                  <div
                    key={log.id}
                    className={cn(
                      'group relative border rounded-lg transition-all duration-200',
                      isActive
                        ? 'bg-primary/20 border-primary/30'
                        : 'bg-zinc-800/30 border-zinc-800 hover:border-zinc-700'
                    )}
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    {/* Header row */}
                    <div
                      className="flex items-center justify-between p-4 cursor-pointer"
                      onClick={() => setExpandedLog(isExpanded ? null : log.id)}
                    >
                      <div className="flex items-center gap-3">
                        <CalendarDays className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                        <div>
                          <span className="text-sm font-bold text-zinc-200 font-mono">
                            {log.date}
                          </span>
                          <span className="ml-2 text-xs text-brand/70 font-mono">
                            {getDayLabel(log.date)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {log.totalHours && (
                          <span className="text-xs font-mono text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded">
                            {log.totalHours}
                          </span>
                        )}
                        <div className="flex items-center gap-1">
                          {log.timeIn && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-primary/20 text-brand border border-primary/30">
                              AM
                            </span>
                          )}
                          {log.pmTimeIn && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                              PM
                            </span>
                          )}
                        </div>
                        <Badge className={cn(
                          'text-[10px] px-2 py-0.5 font-medium',
                          isActive
                            ? 'bg-primary/20 text-brand border-primary/30'
                            : 'bg-zinc-700/50 text-zinc-400 border-zinc-600'
                        )}>
                          {isActive ? 'ACTIVE' : 'DONE'}
                        </Badge>
                        <div className="flex items-center gap-1">
                          {isExpanded
                            ? <ChevronUp className="h-3.5 w-3.5 text-zinc-500" />
                            : <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                          }
                          <button
                            onClick={(e) => { e.stopPropagation(); openEditModal(log); }}
                            className="p-1 rounded hover:bg-zinc-700 text-zinc-500 hover:text-zinc-300"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expanded detail – mirrors the Excel layout */}
                    {isExpanded && (
                      <div className="px-4 pb-4 space-y-3">
                        <Separator className="bg-zinc-800" />

                        {/* MORNING block */}
                        <div>
                          <div className="flex items-center gap-1.5 mb-2">
                            <Sun className="h-3 w-3 text-brand" />
                            <span className="text-[10px] font-mono uppercase tracking-widest text-brand">
                              Morning
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-xs">
                            <div className="bg-zinc-900/60 rounded p-2">
                              <span className="text-zinc-500 block text-[9px] uppercase mb-1">Time In</span>
                              <span className="font-mono text-zinc-200">{fmtTime(log.timeIn)}</span>
                            </div>
                            <div className="bg-zinc-900/60 rounded p-2">
                              <span className="text-zinc-500 block text-[9px] uppercase mb-1">Time Out</span>
                              <span className="font-mono text-zinc-200">{fmtTime(log.timeOut)}</span>
                            </div>
                            <div className="bg-zinc-900/60 rounded p-2">
                              <span className="text-zinc-500 block text-[9px] uppercase mb-1">Duration</span>
                              <span className="font-mono text-zinc-200">
                                {log.timeIn && log.timeOut
                                  ? fmtDuration(log.timeIn, log.timeOut, currentTime)
                                  : isActive && activeSession?.isAfternoon === false
                                    ? fmtDuration(log.timeIn, null, currentTime)
                                    : '—'}
                              </span>
                            </div>
                          </div>
                          {log.task && (
                            <p className="mt-2 text-xs text-zinc-300 bg-zinc-900/60 rounded p-2 leading-relaxed">
                              {log.task}
                            </p>
                          )}
                        </div>

                        {/* AFTERNOON block */}
                        {(log.pmTimeIn || canStartAfternoon(log)) && (
                          <>
                            <Separator className="bg-zinc-800" />
                            <div>
                              <div className="flex items-center gap-1.5 mb-2">
                                <Sunset className="h-3 w-3 text-indigo-400" />
                                <span className="text-[10px] font-mono uppercase tracking-widest text-indigo-400">
                                  Afternoon
                                </span>
                              </div>
                              {log.pmTimeIn ? (
                                <>
                                  <div className="grid grid-cols-3 gap-2 text-xs">
                                    <div className="bg-zinc-900/60 rounded p-2">
                                      <span className="text-zinc-500 block text-[9px] uppercase mb-1">Time In</span>
                                      <span className="font-mono text-zinc-200">{fmtTime(log.pmTimeIn)}</span>
                                    </div>
                                    <div className="bg-zinc-900/60 rounded p-2">
                                      <span className="text-zinc-500 block text-[9px] uppercase mb-1">Time Out</span>
                                      <span className="font-mono text-zinc-200">{fmtTime(log.pmTimeOut)}</span>
                                    </div>
                                    <div className="bg-zinc-900/60 rounded p-2">
                                      <span className="text-zinc-500 block text-[9px] uppercase mb-1">Duration</span>
                                      <span className="font-mono text-zinc-200">
                                        {log.pmTimeIn && log.pmTimeOut
                                          ? fmtDuration(log.pmTimeIn, log.pmTimeOut, currentTime)
                                          : isActive && activeSession?.isAfternoon === true
                                            ? fmtDuration(log.pmTimeIn, null, currentTime)
                                            : '—'}
                                      </span>
                                    </div>
                                  </div>
                                  {log.pmTask && (
                                    <p className="mt-2 text-xs text-zinc-300 bg-zinc-900/60 rounded p-2 leading-relaxed">
                                      {log.pmTask}
                                    </p>
                                  )}
                                </>
                              ) : (
                                <p className="text-[11px] text-zinc-600 italic">
                                  Afternoon session not started
                                </p>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Grand total */}
              <div className="mt-4 pt-4 border-t border-zinc-800 flex justify-end">
                {(() => {
                  let ms = 0;
                  filteredLogs.forEach((log) => {
                    if (log.timeIn && log.timeOut) {
                      ms += new Date(log.timeOut).getTime() - new Date(log.timeIn).getTime();
                    }
                    if (log.pmTimeIn && log.pmTimeOut) {
                      ms += new Date(log.pmTimeOut).getTime() - new Date(log.pmTimeIn).getTime();
                    }
                  });
                  const h = Math.floor(ms / (1000 * 60 * 60));
                  const m = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
                  return (
                    <div className="bg-primary/10 border border-primary/30 rounded-lg px-4 py-2 flex items-center gap-3">
                      <Clock className="h-4 w-4 text-brand" />
                      <span className="text-xs font-medium text-zinc-400">
                        {isFilterActive ? 'Filtered Total:' : 'Total Hours:'}
                      </span>
                      <span className="text-sm font-bold text-brand">{h}h {m}m</span>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </ScrollArea>
      </Card>

      {/* Export Modal */}
      <Dialog open={exportModalOpen} onOpenChange={setExportModalOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-zinc-100">
              {exportType === 'excel' ? 'Export Excel' : exportType === 'pdf' ? 'Export PDF' : 'Export Overtime PDF'}
            </DialogTitle>
            <DialogDescription className="text-zinc-400">
              Select date range to export
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Date Range Inputs */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400 uppercase tracking-wider">Start Date</label>
                <Input
                  type="date"
                  value={dateRange.from ? format(dateRange.from, 'yyyy-MM-dd') : ''}
                  onChange={(e) => setDateRange({ ...dateRange, from: e.target.value ? new Date(e.target.value) : undefined })}
                  className="bg-zinc-800 border-zinc-700 text-zinc-200"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400 uppercase tracking-wider">End Date</label>
                <Input
                  type="date"
                  value={dateRange.to ? format(dateRange.to, 'yyyy-MM-dd') : ''}
                  onChange={(e) => setDateRange({ ...dateRange, to: e.target.value ? new Date(e.target.value) : undefined })}
                  className="bg-zinc-800 border-zinc-700 text-zinc-200"
                />
              </div>
            </div>

            {/* Action Options */}
            {(exportType === 'pdf' || exportType === 'ot-pdf') && (
              <div className="space-y-2">
                <label className="text-xs text-zinc-400 uppercase tracking-wider">Action</label>
                <div className="flex gap-2">
                  <Button
                    variant={exportAction === 'download' ? 'default' : 'outline'}
                    onClick={() => setExportAction('download')}
                    className={cn(
                      "flex-1",
                      exportAction === 'download'
                        ? 'bg-primary hover:bg-primary-strong'
                        : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100'
                    )}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                  <Button
                    variant={exportAction === 'print' ? 'default' : 'outline'}
                    onClick={() => setExportAction('print')}
                    className={cn(
                      "flex-1",
                      exportAction === 'print'
                        ? 'bg-primary hover:bg-primary-strong'
                        : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100'
                    )}
                  >
                    <Printer className="h-4 w-4 mr-2" />
                    Print
                  </Button>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setExportModalOpen(false)}
              className="bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100"
            >
              Cancel
            </Button>
            <Button
              onClick={handleExportConfirm}
              disabled={exportLoading}
              className="rounded-full bg-primary hover:bg-primary-strong text-primary-foreground"
            >
              {exportLoading ? 'Processing...' : exportType === 'excel' ? 'Download Excel' : exportAction === 'print' ? 'Print PDF' : 'Download PDF'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit/Delete Modal */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-zinc-100 max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-zinc-100">Edit Record</DialogTitle>
            <DialogDescription className="text-zinc-400">
              Edit or delete attendance record for {editingLog?.date}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
            {/* Date */}
            <div className="space-y-1.5">
              <label className="text-xs text-zinc-400 uppercase tracking-wider">Date</label>
              <Input
                type="date"
                value={editForm.date}
                onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                className="bg-zinc-800 border-zinc-700 text-zinc-200"
              />
            </div>

            {/* Morning Session */}
            <div className="space-y-2 border border-zinc-700 rounded p-3">
              <div className="flex items-center gap-1.5">
                <Sun className="h-3 w-3 text-brand" />
                <span className="text-xs font-mono uppercase tracking-widest text-brand">Morning</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-500">Time In</label>
                  <Input
                    type="datetime-local"
                    value={editForm.timeIn}
                    onChange={(e) => setEditForm({ ...editForm, timeIn: e.target.value })}
                    className="bg-zinc-800 border-zinc-700 text-zinc-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-500">Time Out</label>
                  <Input
                    type="datetime-local"
                    value={editForm.timeOut}
                    onChange={(e) => setEditForm({ ...editForm, timeOut: e.target.value })}
                    className="bg-zinc-800 border-zinc-700 text-zinc-200"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-500">Task</label>
                <Textarea
                  value={editForm.task}
                  onChange={(e) => setEditForm({ ...editForm, task: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-zinc-200"
                  rows={2}
                />
              </div>
            </div>

            {/* Afternoon Session */}
            <div className="space-y-2 border border-zinc-700 rounded p-3">
              <div className="flex items-center gap-1.5">
                <Sunset className="h-3 w-3 text-indigo-400" />
                <span className="text-xs font-mono uppercase tracking-widest text-indigo-400">Afternoon</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-500">Time In</label>
                  <Input
                    type="datetime-local"
                    value={editForm.pmTimeIn}
                    onChange={(e) => setEditForm({ ...editForm, pmTimeIn: e.target.value })}
                    className="bg-zinc-800 border-zinc-700 text-zinc-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-500">Time Out</label>
                  <Input
                    type="datetime-local"
                    value={editForm.pmTimeOut}
                    onChange={(e) => setEditForm({ ...editForm, pmTimeOut: e.target.value })}
                    className="bg-zinc-800 border-zinc-700 text-zinc-200"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-500">Task</label>
                <Textarea
                  value={editForm.pmTask}
                  onChange={(e) => setEditForm({ ...editForm, pmTask: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-zinc-200"
                  rows={2}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="flex justify-between">
            <DeleteRecordDialog date={editingLog?.date} disabled={actionLoading} onConfirm={handleDelete} />
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setEditModalOpen(false)}
                className="bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100"
              >
                Cancel
              </Button>
              <Button
                onClick={handleEditSave}
                disabled={actionLoading}
                className="rounded-full bg-primary hover:bg-primary-strong text-primary-foreground"
              >
                {actionLoading ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
