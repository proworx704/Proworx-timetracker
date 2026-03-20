import { useQuery, useMutation } from "convex/react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Pencil,
  Clock,
  DollarSign,
  CheckCircle2,
  AlertCircle,
  XCircle,
} from "lucide-react";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useRequiredOrg } from "@/contexts/OrgContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  formatDateShort,
  formatDateLong,
  formatHours,
  formatTime12hr,
  formatCurrency,
  getWeekStart,
  getWeekDays,
  shiftWeek,
  today,
} from "@/lib/dateUtils";

/** Status badge component */
function StatusBadge({ status }: { status?: string }) {
  const effectiveStatus = status || "approved";
  switch (effectiveStatus) {
    case "pending":
      return (
        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-amber-300 text-amber-700 bg-amber-50">
          <AlertCircle className="h-2.5 w-2.5 mr-0.5" />
          Pending
        </Badge>
      );
    case "approved":
      return (
        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-emerald-300 text-emerald-700 bg-emerald-50">
          <CheckCircle2 className="h-2.5 w-2.5 mr-0.5" />
          Approved
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-red-300 text-red-700 bg-red-50">
          <XCircle className="h-2.5 w-2.5 mr-0.5" />
          Rejected
        </Badge>
      );
    default:
      return null;
  }
}

export default function WorkerDashboardPage() {
  const { linkedWorkerId } = useRequiredOrg();

  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date()));
  const weekEnd = useMemo(() => {
    const d = new Date(weekStart + "T12:00:00");
    d.setDate(d.getDate() + 6);
    return d.toISOString().split("T")[0];
  }, [weekStart]);

  const myWorker = useQuery(api.workers.getMyWorkerRecord);
  const entries = useQuery(api.timeEntries.listByWeek, { weekStart, weekEnd }) ?? [];
  const payouts = useQuery(api.weeklyPayouts.listByWeek, { weekStart }) ?? [];

  const createEntry = useMutation(api.timeEntries.create);
  const updateEntry = useMutation(api.timeEntries.update);
  const removeEntry = useMutation(api.timeEntries.remove);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<Id<"timeEntries"> | null>(null);
  const [date, setDate] = useState(() => today());
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");
  const [notes, setNotes] = useState("");

  const isCurrentWeek = weekStart === getWeekStart(new Date());
  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);

  // Filter entries for just this worker
  const myEntries = useMemo(
    () => entries.filter((e) => e.workerId === linkedWorkerId),
    [entries, linkedWorkerId]
  );

  // My payout for this week
  const myPayout = useMemo(
    () => payouts.find((p) => p.workerId === linkedWorkerId),
    [payouts, linkedWorkerId]
  );

  // Only count approved hours for stats
  const approvedEntries = myEntries.filter((e) => !e.status || e.status === "approved");
  const pendingEntries = myEntries.filter((e) => e.status === "pending");
  const totalHours = approvedEntries.reduce((sum, e) => sum + e.hoursWorked, 0);
  const pendingHours = pendingEntries.reduce((sum, e) => sum + e.hoursWorked, 0);

  // Group entries by day
  const entriesByDay = useMemo(() => {
    const map: Record<string, typeof myEntries> = {};
    for (const day of weekDays) {
      map[day] = myEntries
        .filter((e) => e.date === day)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [myEntries, weekDays]);

  const previewHours = useMemo(() => {
    if (!startTime || !endTime) return 0;
    const [sH, sM] = startTime.split(":").map(Number);
    const [eH, eM] = endTime.split(":").map(Number);
    let hours = eH - sH + (eM - sM) / 60;
    if (hours < 0) hours += 24;
    return Math.round(hours * 100) / 100;
  }, [startTime, endTime]);

  const openCreate = (presetDate?: string) => {
    setEditingId(null);
    setDate(presetDate ?? today());
    setStartTime("08:00");
    setEndTime("17:00");
    setNotes("");
    setDialogOpen(true);
  };

  const openEdit = (entry: (typeof myEntries)[0]) => {
    setEditingId(entry._id);
    setDate(entry.date);
    setStartTime(entry.startTime);
    setEndTime(entry.endTime);
    setNotes(entry.notes ?? "");
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!linkedWorkerId) {
      toast.error("No linked worker record found");
      return;
    }
    if (!date || !startTime || !endTime) {
      toast.error("Fill in all fields");
      return;
    }
    try {
      if (editingId) {
        await updateEntry({
          id: editingId,
          date,
          startTime,
          endTime,
          notes: notes.trim() || undefined,
        });
        toast.success("Entry updated");
      } else {
        await createEntry({
          workerId: linkedWorkerId,
          date,
          startTime,
          endTime,
          notes: notes.trim() || undefined,
        });
        toast.success("Time submitted for approval!");
      }
      setDialogOpen(false);
    } catch {
      toast.error("Something went wrong");
    }
  };

  const handleDelete = async (id: Id<"timeEntries">) => {
    try {
      await removeEntry({ id });
      toast.success("Entry removed");
    } catch {
      toast.error("You can only delete pending entries");
    }
  };

  if (!linkedWorkerId) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">My Hours</h1>
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Clock className="mx-auto h-8 w-8 mb-2 opacity-50" />
            <p className="text-lg mb-1">Account not linked</p>
            <p>
              Your account hasn't been linked to a worker record yet. Please
              contact your admin.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Hours</h1>
          <p className="text-muted-foreground">
            {formatDateLong(weekStart)} — {formatDateLong(weekEnd)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setWeekStart(shiftWeek(weekStart, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {!isCurrentWeek && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setWeekStart(getWeekStart(new Date()))}
            >
              This Week
            </Button>
          )}
          <Button
            variant="outline"
            size="icon"
            onClick={() => setWeekStart(shiftWeek(weekStart, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved Hours</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatHours(totalHours)}</div>
            <p className="text-xs text-muted-foreground">
              {approvedEntries.length} approved{pendingEntries.length > 0 && (
                <span className="text-amber-600"> · {formatHours(pendingHours)} pending</span>
              )}
            </p>
          </CardContent>
        </Card>
        {myWorker && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rate</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatCurrency(myWorker.hourlyRate)}/hr
              </div>
              <p className="text-xs text-muted-foreground">
                ~{formatCurrency(totalHours * myWorker.hourlyRate)} gross (approved)
              </p>
            </CardContent>
          </Card>
        )}
        {myPayout && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Net Pay</CardTitle>
              <DollarSign className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">
                {formatCurrency(myPayout.netPay)}
              </div>
              <p className="text-xs text-muted-foreground">
                {myPayout.isPaid ? (
                  <span className="text-emerald-600">✓ Paid</span>
                ) : (
                  `Due ${formatDateShort(myPayout.payDate)}`
                )}
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Log Time Button */}
      <Button onClick={() => openCreate()}>
        <Plus className="mr-2 h-4 w-4" />
        Log Time
      </Button>

      {/* Week Grid */}
      <div className="space-y-3">
        {weekDays.map((day) => {
          const dayEntries = entriesByDay[day] ?? [];
          const dayApproved = dayEntries.filter((e) => !e.status || e.status === "approved");
          const dayHours = dayApproved.reduce((sum, e) => sum + e.hoursWorked, 0);

          return (
            <Card key={day}>
              <CardHeader className="pb-2 pt-4 px-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CardTitle className="text-sm font-medium">
                      {formatDateShort(day)}
                    </CardTitle>
                    {dayEntries.length > 0 && (
                      <Badge variant="secondary" className="text-xs">
                        {formatHours(dayHours)} approved
                      </Badge>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => openCreate(day)}
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Add
                  </Button>
                </div>
              </CardHeader>
              {dayEntries.length > 0 && (
                <CardContent className="px-4 pb-3 pt-0">
                  <div className="space-y-2">
                    {dayEntries.map((entry) => {
                      const isPending = entry.status === "pending";
                      const isRejected = entry.status === "rejected";
                      return (
                        <div
                          key={entry._id}
                          className={`flex items-center justify-between rounded-md px-3 py-2 ${
                            isRejected
                              ? "bg-red-50 dark:bg-red-950/20"
                              : isPending
                                ? "bg-amber-50 dark:bg-amber-950/20"
                                : "bg-muted/50"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="text-sm font-medium">
                                {formatTime12hr(entry.startTime)} –{" "}
                                {formatTime12hr(entry.endTime)}
                              </span>
                            </div>
                            <Badge variant="secondary" className="text-xs">
                              {formatHours(entry.hoursWorked)}
                            </Badge>
                            <StatusBadge status={entry.status} />
                            {entry.notes && (
                              <span className="text-xs text-muted-foreground hidden sm:inline">
                                — {entry.notes}
                              </span>
                            )}
                            {entry.adminNotes && (
                              <span className="text-xs text-red-600 hidden sm:inline">
                                Admin: {entry.adminNotes}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {/* Only show edit/delete for pending entries */}
                            {isPending && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => openEdit(entry)}
                                >
                                  <Pencil className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive hover:text-destructive"
                                  onClick={() => handleDelete(entry._id)}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit Time Entry" : "Log Time"}
            </DialogTitle>
            <DialogDescription>
              {editingId
                ? "Update your pending entry."
                : "Submit your work hours for admin approval."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="start">Start Time *</Label>
                <Input
                  id="start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="end">End Time *</Label>
                <Input
                  id="end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>
            {previewHours > 0 && (
              <div className="rounded-md bg-muted/50 p-3 text-sm">
                <span className="font-medium">{formatHours(previewHours)}</span>
                {myWorker && (
                  <span className="text-muted-foreground">
                    {" "}
                    · {formatCurrency(previewHours * myWorker.hourlyRate)} gross
                  </span>
                )}
              </div>
            )}
            <div>
              <Label htmlFor="notes">Notes</Label>
              <Input
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes (e.g. job details)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>
              {editingId ? "Save Changes" : "Submit for Approval"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
