import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useIsMobile } from "@/hooks/use-mobile";
import { classBand, type ClassFigure } from "@/lib/analytics";
import { beceGradeLabel } from "@/lib/grading";

const ticks = [0, 20, 40, 60, 80, 100];
const axis = { tick: { fill: "var(--muted-foreground)", fontSize: 12 }, axisLine: { stroke: "var(--border)" }, tickLine: false };

function ClassTick({ x, y, payload, mobile }: { x: number; y: number; payload: { value: string }; mobile: boolean }) {
  const name = payload.value;
  const limit = mobile ? 16 : 13;
  return (
    <text x={x} y={y} dy={mobile ? 4 : 12} textAnchor={mobile ? "end" : "middle"} fill="var(--muted-foreground)" fontSize={12}>
      <title>{name}</title>
      {name.length > limit ? `${name.slice(0, limit - 1)}…` : name}
    </text>
  );
}

export function ClassAverageChart({ rows, mean, passingScore, compact = false }: { rows: ClassFigure[]; mean: number | null; passingScore: number | null; compact?: boolean }) {
  const mobile = useIsMobile();
  return (
    <>
      <div className={compact ? "overflow-x-auto px-1 pt-2" : "overflow-x-auto rounded-lg border bg-card px-2 pt-4 sm:px-4"} aria-label="Average final grade by class">
        <ResponsiveContainer width="100%" minWidth={mobile ? 0 : Math.max(0, rows.length * 105)} height={mobile ? Math.max(225, rows.length * 52 + 54) : compact ? 290 : 360}>
          <BarChart data={rows} layout={mobile ? "vertical" : "horizontal"} margin={{ top: 22, right: mobile ? 40 : 14, bottom: 10, left: 0 }} accessibilityLayer>
            <CartesianGrid stroke="var(--border)" vertical={mobile} horizontal={!mobile} />
            {mobile
              ? <XAxis {...axis} type="number" domain={[0, 100]} ticks={ticks} />
              : <XAxis dataKey="name" type="category" tickLine={false} axisLine={false} interval={0} tick={(props) => <ClassTick {...props} mobile={false} />} />}
            {mobile
              ? <YAxis dataKey="name" type="category" width={105} tickLine={false} axisLine={false} interval={0} tick={(props) => <ClassTick {...props} mobile />} />
              : <YAxis {...axis} type="number" width={34} domain={[0, 100]} ticks={ticks} />}
            <Tooltip trigger={mobile ? "click" : "hover"} cursor={{ fill: "var(--muted)", opacity: 0.4 }} content={({ active, payload }) => {
              const row = payload?.[0]?.payload as ClassFigure | undefined;
              if (!active || !row) return null;
              return <div className="max-w-52 break-words rounded-md border bg-popover p-3 text-sm text-popover-foreground shadow-md">
                <p className="font-semibold">{row.name}</p>
                <p>{row.average === null ? "No calculated grade" : `${row.average.toFixed(1)}% · ${beceGradeLabel(row.average)}`}</p>
                <p className="mt-1 text-xs text-muted-foreground">Based on {row.graded} of {row.students} students.</p>
              </div>;
            }} />
            <Bar dataKey="average" name="Average final grade" maxBarSize={48} isAnimationActive={false} radius={mobile ? [0, 4, 4, 0] : [4, 4, 0, 0]}>
              {rows.map((row) => <Cell key={row.id} fill={row.average === null ? "var(--muted)" : `var(--${classBand(row.average)})`} />)}
              <LabelList dataKey="average" position={mobile ? "right" : "top"} offset={7} fill="var(--foreground)" fontSize={12} formatter={(value: number | null) => value === null ? "" : value.toFixed(1)} />
            </Bar>
            {mean !== null && <ReferenceLine {...(mobile ? { x: mean } : { y: mean })} stroke="var(--foreground)" strokeWidth={2} strokeDasharray="6 4" />}
            {passingScore !== null && <ReferenceLine {...(mobile ? { x: passingScore } : { y: passingScore })} stroke="var(--primary)" strokeWidth={2} strokeDasharray="2 4" />}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
        {mean !== null && <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-foreground" />{compact ? `Average ${mean.toFixed(1)}` : `Selected class average: ${mean.toFixed(1)}%`}</span>}
        {passingScore !== null && <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dotted border-primary" />{compact ? `Pass mark ${passingScore}` : `Minimum passing score: ${passingScore}%`}</span>}
      </div>
    </>
  );
}