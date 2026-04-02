import { useQuery, useMutation } from "convex/react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  Users,
  CalendarDays,
  CheckCircle2,
  Circle,
  AlertCircle,
  Check,
  X,
  Pencil,
  Trash2,
} from "lucide-react";
import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  formatCurrency,
  formatDateShort,
  formatDateLong,
  formatHours,
  formatTime12hr,
  getWeekStart,
  getWeekDays,
  shiftWeek,
  getPayDate,
} from "@/lib/dateUtils";

export default function DashboardPage() {
  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date()));
  const weekEnd = useMemo(() => {
    const d = new Date(weekStart + "T12:00:00");
    d.setDate(d.getDate() + 6);
    return d.toISOString().split("T")[0];
  }, [weekStart]);

  const workers = useQuery(api.workers.list) ?? [];
  const entries = useQuery(api.timeEntries.listByWeek, { weekStart, weekEnd }) ?? [];
  const payouts = useQuery(api.weeklyPayouts.listByWeek, { weekStart }) ?? [];
  const pendingEntries = useQuery(api.timeEntries.listPending) ?? [];
  const generatePayouts = useMutation(api.weeklyPayouts.generate);
  const markPaid = useMutation(api.weeklyPayouts.markPaid);
  const markUnpaid = useMutation(api.weeklyPayouts.markUnpaid);
  const removePayout = useMutation(api.weeklyPayouts.remove);
  const approveEntry = useMutation(api.timeEntries.approve);
  const rejectEntry = useMutation(api.timeEntries.reject);
  const adjustAndApprove = useMutation(api.timeEntries.adjustAndApprove);

  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);
  const payDate = useMemo(() => getPayDate(weekEnd), [weekEnd]);
  const isCurrentWeek = weekStart === getWeekStart(new Date());

  // Only count approved entries for stats
  const approvedEntries = useMemo(
    () => entries.filter((e) => !e.status || e.status === "approved"),
    [entries]
  );
  const pendingWeekEntries = useMemo(
    () => entries.filter((e) => e.status === "pending"),
    [entries]
  );

  const totalHours = approvedEntries.reduce((sum, e) => sum + e.hoursWorked, 0);
  const activeWorkerIds = new Set(approvedEntries.map((e) => e.workerId));
  const workerMap = Object.fromEntries(workers.map((w) => [w._id, w]));

  // Per-worker summary (approved only)
  const workerSummaries = useMemo(() => {
    const map: Record<string, { hours: number; entries: typeof approvedEntries }> = {};
    for (const e of approvedEntries) {
      if (!map[e.workerId]) map[e.workerId] = { hours: 0, entries: [] };
      map[e.workerId].hours += e.hoursWorked;
      map[e.workerId].entries.push(e);
    }
    return map;
  }, [approvedEntries]);

  const totalGrossPay = payouts.reduce((sum, p) => sum + p.grossPay, 0);
  const totalNetPay = payouts.reduce((sum, p) => sum + p.netPay, 0);
  const totalDeductions = payouts.reduce((sum, p) => sum + p.totalDeductions, 0);
  const allPaid = payouts.length > 0 && payouts.every((p) => p.isPaid);

  // Delete payout dialog state
  const [deletePayoutDialog, setDeletePayoutDialog] = useState<{
    open: boolean;
    payoutId?: Id<"weeklyPayouts">;
    workerName?: string;
  }>({ open: false });

  const handleDeletePayout = async () => {
    if (!deletePayoutDialog.payoutId) return;
    try {
      await removePayout({ id: deletePayoutDialog.payoutId });
      toast.success("Payout deleted");
      setDeletePayoutDialog({ open: false });
    } catch {
      toast.error("Failed to delete payout");
    }
  };

  // Adjust dialog state
  const [adjustDialog, setAdjustDialog] = useState<{
    open: boolean;
    entryId?: Id<"timeEntries">;
    workerName?: string;
    date?: string;
    startTime: string;
    endTime: string;
    notes: string;
  }>({ open: false, startTime: "", endTime: "", notes: "" });

  const openAdjust = (entry: (typeof pendingEntries)[0]) => {
    setAdjustDialog({
      open: true,
      entryId: entry._id,
      workerName: workerMap[entry.workerId]?.name ?? "Worker",
      date: entry.date,
      startTime: entry.startTime,
      endTime: entry.endTime,
      notes: "",
    });
  };

  const handleAdjustSave = async () => {
    if (!adjustDialog.entryId) return;
    try {
      await adjustAndApprove({
        id: adjustDialog.entryId,
        startTime: adjustDialog.startTime,
        endTime: adjustDialog.endTime,
        adminNotes: adjustDialog.notes.trim() || undefined,
      });
      toast.success("Hours adjusted and approved");
      setAdjustDialog({ open: false, startTime: "", endTime: "", notes: "" });
    } catch {
      toast.error("Failed to adjust");
    }
  };

  const handleApprove = async (id: Id<"timeEntries">) => {
    try {
      await approveEntry({ id });
      toast.success("Entry approved");
    } catch {
      toast.error("Failed to approve");
    }
  };

  const handleReject = async (id: Id<"timeEntries">) => {
    try {
      await rejectEntry({ id });
      toast.success("Entry rejected");
    } catch {
      toast.error("Failed to reject");
    }
  };

  const handleGenerate = async () => {
    await generatePayouts({ weekStart, weekEnd });
  };

  return (
    <div className="space-y-6">
      {/* Week Navigation */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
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

      {/* Pending Approvals Banner */}
      {pendingEntries.length > 0 && (
        <Card className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-600" />
              <CardTitle className="text-base text-amber-800 dark:text-amber-200">
                {pendingEntries.length} Pending Approval{pendingEntries.length !== 1 ? "s" : ""}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingEntries.map((entry) => {
              const worker = workerMap[entry.workerId];
              return (
                <div
                  key={entry._id}
                  className="flex items-center justify-between rounded-lg bg-white dark:bg-gray-900 p-3 shadow-sm"
                >
                  <div className="space-y-0.5">
                    <div className="font-medium text-sm">
                      {worker?.name ?? "Unknown Worker"}
                    </div>
                    <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3">
                      <span>{formatDateShort(entry.date)}</span>
                      <span>
                        {formatTime12hr(entry.startTime)} – {formatTime12hr(entry.endTime)}
                      </span>
                      <span className="font-medium">{formatHours(entry.hoursWorked)}</span>
                      {entry.notes && <span className="italic">"{entry.notes}"</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1"
                      onClick={() => openAdjust(entry)}
                    >
                      <Pencil className="h-3 w-3" />
                      Adjust
                    </Button>
                    <Button
                      size="sm"
                      variant="default"
                      className="h-8 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => handleApprove(entry._id)}
                    >
                      <Check className="h-3 w-3" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="h-8 text-xs gap-1"
                      onClick={() => handleReject(entry._id)}
                    >
                      <X className="h-3 w-3" />
                      Reject
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved Hours</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatHours(totalHours)}</div>
            <p className="text-xs text-muted-foreground">
              {approvedEntries.length} approved{pendingWeekEntries.length > 0 && (
                <span className="text-amber-600"> · {pendingWeekEntries.length} pending</span>
              )}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gross Pay</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {payouts.length > 0 ? formatCurrency(totalGrossPay) : "—"}
            </div>
            <p className="text-xs text-muted-foreground">
              {payouts.length > 0
                ? `${formatCurrency(totalDeductions)} in taxes`
                : "Generate payouts to calculate"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Net Payout</CardTitle>
            <DollarSign className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">
              {payouts.length > 0 ? formatCurrency(totalNetPay) : "—"}
            </div>
            <p className="text-xs text-muted-foreground">
              {payouts.length > 0 ? (
                allPaid ? (
                  <span className="text-emerald-600">✓ All paid</span>
                ) : (
                  `Due ${formatDateShort(payDate)}`
                )
              ) : (
                "After tax deductions"
              )}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Workers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeWorkerIds.size}</div>
            <p className="text-xs text-muted-foreground">
              of {workers.filter((w) => w.isActive).length} active logged hours
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        <Link to="/time-entries">
          <Button>
            <Clock className="mr-2 h-4 w-4" />
            Log Time
          </Button>
        </Link>
        {approvedEntries.length > 0 && (
          <Button variant="outline" onClick={handleGenerate}>
            <CalendarDays className="mr-2 h-4 w-4" />
            {payouts.length > 0 ? "Recalculate Payouts" : "Generate Payouts"}
          </Button>
        )}
      </div>

      {/* Worker Weekly Breakdown */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Worker Breakdown</h2>
        {workers.filter((w) => w.isActive).length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              <Users className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p>No workers yet.</p>
              <Link to="/workers">
                <Button variant="link">Add your first worker →</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {workers
              .filter((w) => w.isActive)
              .map((worker) => {
                const summary = workerSummaries[worker._id];
                const payout = payouts.find((p) => p.workerId === worker._id);
                return (
                  <Card key={worker._id}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{worker.name}</CardTitle>
                        <Badge variant="secondary">
                          {formatCurrency(worker.hourlyRate)}/hr
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {summary ? (
                        <>
                          {/* Daily entries */}
                          <div className="space-y-1">
                            {weekDays.map((day) => {
                              const dayEntries = summary.entries.filter(
                                (e) => e.date === day
                              );
                              if (dayEntries.length === 0) return null;
                              const dayHours = dayEntries.reduce(
                                (s, e) => s + e.hoursWorked,
                                0
                              );
                              return (
                                <div
                                  key={day}
                                  className="flex items-center justify-between text-sm"
                                >
                                  <span className="text-muted-foreground">
                                    {formatDateShort(day)}
                                  </span>
                                  <div className="flex items-center gap-3">
                                    <span className="text-xs text-muted-foreground">
                                      {dayEntries
                                        .map(
                                          (e) =>
                                            `${formatTime12hr(e.startTime)}–${formatTime12hr(e.endTime)}`
                                        )
                                        .join(", ")}
                                    </span>
                                    <span className="font-medium w-12 text-right">
                                      {formatHours(dayHours)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          <div className="border-t pt-2 flex items-center justify-between text-sm font-medium">
                            <span>Total: {formatHours(summary.hours)}</span>
                            {payout && (
                              <span className="text-emerald-600">
                                Net: {formatCurrency(payout.netPay)}
                              </span>
                            )}
                          </div>
                          {payout && (
                            <div className="space-y-2">
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                {payout.isPaid ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                ) : (
                                  <Circle className="h-3.5 w-3.5" />
                                )}
                                {payout.isPaid
                                  ? "Paid via Zelle"
                                  : `Pay by ${formatDateShort(payout.payDate)}`}
                              </div>
                              <div className="flex items-center gap-2">
                                <Button
                                  variant={payout.isPaid ? "secondary" : "default"}
                                  size="sm"
                                  className={`flex-1 h-8 text-xs ${!payout.isPaid ? "bg-emerald-600 hover:bg-emerald-700" : ""}`}
                                  onClick={() =>
                                    payout.isPaid
                                      ? markUnpaid({ id: payout._id })
                                      : markPaid({ id: payout._id })
                                  }
                                >
                                  {payout.isPaid ? (
                                    <>
                                      <CheckCircle2 className="h-3 w-3 mr-1 text-emerald-500" />
                                      Paid — Undo
                                    </>
                                  ) : (
                                    <>
                                      <Circle className="h-3 w-3 mr-1" />
                                      Mark Paid
                                    </>
                                  )}
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 px-2.5 text-red-400 hover:text-red-600 hover:bg-red-50 border-red-200"
                                  onClick={() =>
                                    setDeletePayoutDialog({
                                      open: true,
                                      payoutId: payout._id,
                                      workerName: worker.name,
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <p className="text-sm text-muted-foreground py-2">
                          No approved hours this week
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
          </div>
        )}
      </div>

      {/* Payout Details */}
      {payouts.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Payout Summary</h2>
          <Card>
            <CardContent className="pt-6">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="pb-2 font-medium">Worker</th>
                      <th className="pb-2 font-medium text-right">Hours</th>
                      <th className="pb-2 font-medium text-right">Gross</th>
                      <th className="pb-2 font-medium text-right">Federal</th>
                      <th className="pb-2 font-medium text-right">NC State</th>
                      <th className="pb-2 font-medium text-right">SS</th>
                      <th className="pb-2 font-medium text-right">Medicare</th>
                      <th className="pb-2 font-medium text-right">Net Pay</th>
                      <th className="pb-2 font-medium text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map((p) => (
                      <tr key={p._id} className="border-b last:border-0">
                        <td className="py-2 font-medium">
                          {workerMap[p.workerId]?.name ?? "Unknown"}
                        </td>
                        <td className="py-2 text-right">{formatHours(p.totalHours)}</td>
                        <td className="py-2 text-right">{formatCurrency(p.grossPay)}</td>
                        <td className="py-2 text-right text-red-500">
                          -{formatCurrency(p.federalTax)}
                        </td>
                        <td className="py-2 text-right text-red-500">
                          -{formatCurrency(p.stateTax)}
                        </td>
                        <td className="py-2 text-right text-red-500">
                          -{formatCurrency(p.socialSecurity)}
                        </td>
                        <td className="py-2 text-right text-red-500">
                          -{formatCurrency(p.medicare)}
                        </td>
                        <td className="py-2 text-right font-semibold text-emerald-600">
                          {formatCurrency(p.netPay)}
                        </td>
                        <td className="py-2 text-center">
                          {p.isPaid ? (
                            <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                              Paid
                            </Badge>
                          ) : (
                            <Badge variant="outline">Unpaid</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                    {payouts.length > 1 && (
                      <tr className="font-semibold bg-muted/50">
                        <td className="py-2">Total</td>
                        <td className="py-2 text-right">
                          {formatHours(payouts.reduce((s, p) => s + p.totalHours, 0))}
                        </td>
                        <td className="py-2 text-right">{formatCurrency(totalGrossPay)}</td>
                        <td className="py-2 text-right text-red-500">
                          -{formatCurrency(payouts.reduce((s, p) => s + p.federalTax, 0))}
                        </td>
                        <td className="py-2 text-right text-red-500">
                          -{formatCurrency(payouts.reduce((s, p) => s + p.stateTax, 0))}
                        </td>
                        <td className="py-2 text-right text-red-500">
                          -{formatCurrency(payouts.reduce((s, p) => s + p.socialSecurity, 0))}
                        </td>
                        <td className="py-2 text-right text-red-500">
                          -{formatCurrency(payouts.reduce((s, p) => s + p.medicare, 0))}
                        </td>
                        <td className="py-2 text-right text-emerald-600">
                          {formatCurrency(totalNetPay)}
                        </td>
                        <td />
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 pt-3 border-t text-sm text-muted-foreground">
                <CalendarDays className="inline h-4 w-4 mr-1" />
                Payment due: <strong>{formatDateLong(payDate)}</strong> (Thursday)
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Adjust Dialog */}
      <Dialog
        open={adjustDialog.open}
        onOpenChange={(open) => {
          if (!open) setAdjustDialog({ open: false, startTime: "", endTime: "", notes: "" });
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust & Approve</DialogTitle>
            <DialogDescription>
              Adjust {adjustDialog.workerName}'s hours for {adjustDialog.date ? formatDateShort(adjustDialog.date) : ""} before approving.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="adj-start">Start Time</Label>
                <Input
                  id="adj-start"
                  type="time"
                  value={adjustDialog.startTime}
                  onChange={(e) =>
                    setAdjustDialog((p) => ({ ...p, startTime: e.target.value }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="adj-end">End Time</Label>
                <Input
                  id="adj-end"
                  type="time"
                  value={adjustDialog.endTime}
                  onChange={(e) =>
                    setAdjustDialog((p) => ({ ...p, endTime: e.target.value }))
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="adj-notes">Note (optional)</Label>
              <Input
                id="adj-notes"
                value={adjustDialog.notes}
                onChange={(e) =>
                  setAdjustDialog((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="e.g. Adjusted from 5pm to 4:30pm"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setAdjustDialog({ open: false, startTime: "", endTime: "", notes: "" })
              }
            >
              Cancel
            </Button>
            <Button onClick={handleAdjustSave} className="bg-emerald-600 hover:bg-emerald-700">
              <Check className="mr-1 h-4 w-4" />
              Adjust & Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Payout Confirmation Dialog */}
      <Dialog
        open={deletePayoutDialog.open}
        onOpenChange={(open) => {
          if (!open) setDeletePayoutDialog({ open: false });
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Payout</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the payout for{" "}
              <strong>{deletePayoutDialog.workerName}</strong> for this week?
              <br />
              <br />
              This removes the payout record. You can always regenerate it later once all hours are logged.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setDeletePayoutDialog({ open: false })}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeletePayout}>
              <Trash2 className="h-4 w-4 mr-1.5" />
              Delete Payout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
