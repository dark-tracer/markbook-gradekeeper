import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { moveNoticesSchema } from "@/lib/studentMove";
import { relativeTime } from "@/lib/dashboard";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

type Notice = { id: string; message: string; target_id: string; created_at: string };
export function MoveNotifications({ attentionCount }: { attentionCount: number }) {
  const { user } = useAuth();
  const [notices, setNotices] = useState<Notice[]>([]);
  useEffect(() => {
    let live = true;
    const load = async () => {
      if (!user) return;
      const { data, error } = await supabase.rpc("recent_student_moves");
      const parsed = moveNoticesSchema.safeParse(data);
      if (live && !error && parsed.success) setNotices(parsed.data);
    };
    void load();
    const refresh = () => { void load(); };
    window.addEventListener("markbook:activity-changed", refresh);
    return () => { live = false; window.removeEventListener("markbook:activity-changed", refresh); };
  }, [user?.id]);
  const count = attentionCount + notices.length;
  return <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Notifications" title="Notifications" className="relative shrink-0 text-muted-foreground"><Bell className="size-5" />{count > 0 && <span className="absolute right-0 top-0 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-semibold leading-4 text-destructive-foreground">{count > 99 ? "99+" : count}</span>}</Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="max-h-[70dvh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto"><DropdownMenuLabel>Notifications</DropdownMenuLabel><DropdownMenuItem asChild><Link to="/dashboard" search={{}} hash="students-behind">{attentionCount} students need attention<ArrowRight className="ml-auto size-4" /></Link></DropdownMenuItem><DropdownMenuSeparator />{notices.length === 0 ? <p className="px-2 py-3 text-sm text-muted-foreground">No student moves yet.</p> : notices.map((notice) => <DropdownMenuItem key={notice.id} asChild><Link to="/class/$classId" params={{ classId: notice.target_id }} className="block whitespace-normal"><span className="block break-words text-sm">{notice.message}</span><time className="mt-1 block text-xs text-muted-foreground" dateTime={notice.created_at}>{relativeTime(notice.created_at)}</time></Link></DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>;
}