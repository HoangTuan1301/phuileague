import type { Broadcast } from "@sanbong/shared";
import type { Metadata } from "next";
import { BroadcastView } from "@/components/admin/broadcast-view";
import { NoAccess } from "@/components/admin/no-access";
import { getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { can, getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Thông báo hàng loạt") };
}

export default async function BroadcastPage() {
  const session = await getSession();
  const { token, user } = session!;
  if (!can(user, "notify.broadcast")) return <NoAccess />;
  const history = await fetchService<Broadcast[]>("notification", "/admin/broadcasts", { token }).catch(() => []);
  return <BroadcastView history={history} />;
}
