import { useQuery } from "convex/react";
import {
  DollarSign,
  CheckCircle2,
  Circle,
  CalendarDays,
  Receipt,
} from "lucide-react";
import { useMemo } from "react";
import { api } from "../../convex/_generated/api";
import { useRequiredOrg } from "@/contexts/OrgContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  formatCurrency,
  formatDateShort,
  formatDateLong,
  formatHours,
} from "@/lib/dateUtils";

export default function MyPayPage() {
  const { linkedWorkerId } = useRequiredOrg();
  const allPayouts = useQuery(api.weeklyPayouts.list) ?? [];

  // Filter to just my payouts
  const payouts = useMemo(
    () => allPayouts.filter((p) => p.workerId === linkedWorkerId),
    [allPayouts, linkedWorkerId]
  );

  // Totals
  const totalGross = payouts.reduce((s, p) => s + p.grossPay, 0);
  const totalDeductions = payouts.reduce((s, p) => s + p.totalDeductions, 0);
  const totalPaid = payouts
    .filter((p) => p.isPaid)
    .reduce((s, p) => s + p.netPay, 0);
  const totalUnpaid = payouts
    .filter((p) => !p.isPaid)
    .reduce((s, p) => s + p.netPay, 0);

  if (!linkedWorkerId) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">My Pay</h1>
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <DollarSign className="mx-auto h-8 w-8 mb-2 opacity-50" />
            <p className="text-lg mb-1">Account not linked</p>
            <p>Your account hasn't been linked to a worker record yet.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Pay</h1>
        <p className="text-muted-foreground">Your payout history and earnings</p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Earned</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalGross)}</div>
            <p className="text-xs text-muted-foreground">Gross earnings</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Taxes</CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-500">
              -{formatCurrency(totalDeductions)}
            </div>
            <p className="text-xs text-muted-foreground">Total withheld</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Paid</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">
              {formatCurrency(totalPaid)}
            </div>
            <p className="text-xs text-muted-foreground">Received</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <Circle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              {formatCurrency(totalUnpaid)}
            </div>
            <p className="text-xs text-muted-foreground">Awaiting payment</p>
          </CardContent>
        </Card>
      </div>

      {/* Payout History */}
      {payouts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <CalendarDays className="mx-auto h-8 w-8 mb-2 opacity-50" />
            <p className="text-lg mb-1">No payouts yet</p>
            <p>Your payouts will appear here once your admin generates them.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Payout History</h2>
          <div className="space-y-3">
            {payouts.map((p) => (
              <Card key={p._id}>
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <div className="font-medium">
                        Week of {formatDateShort(p.weekStart)} –{" "}
                        {formatDateShort(p.weekEnd)}
                      </div>
                      <div className="text-sm text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                        <span>{formatHours(p.totalHours)} worked</span>
                        <span>{formatCurrency(p.grossPay)} gross</span>
                        <span className="text-red-500">
                          -{formatCurrency(p.totalDeductions)} tax
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Pay date: {formatDateLong(p.payDate)}
                      </div>
                    </div>
                    <div className="text-right space-y-1">
                      <div className="text-lg font-bold text-emerald-600">
                        {formatCurrency(p.netPay)}
                      </div>
                      {p.isPaid ? (
                        <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Paid
                        </Badge>
                      ) : (
                        <Badge variant="outline">
                          <Circle className="h-3 w-3 mr-1" />
                          Pending
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
