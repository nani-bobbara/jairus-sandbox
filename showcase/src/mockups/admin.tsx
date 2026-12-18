// The Admin view: every screen of the admin console (staff only), with sample data, clickable. Web-first:
// the mobile app mode never applies. Roles follow branding/src/roles.ts: super_admin may do
// everything; support opens every screen read-only.
import {
  Activity,
  Ban,
  Building2,
  CalendarRange,
  CircleCheck,
  CreditCard,
  Database,
  FileClock,
  KeyRound,
  Mail,
  Palette,
  Pencil,
  Plus,
  Save,
  Server,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  Wrench,
} from "lucide-react"
import { Children, useState, type ReactNode } from "react"
import {
  Alert,
  AppShell,
  AuthLayout,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChangePasswordForm,
  Checkbox,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  ForgotPasswordForm,
  Input,
  Label,
  ListWorkspace,
  PageContent,
  PageHeader,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  RadioGroup,
  RadioGroupItem,
  BrandLockup,
  ResetPasswordForm,
  ScrollArea,
  SearchTrigger,
  SectionCard,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SignInForm,
  StatCard,
  StatGroup,
  Switch,
  Textarea,
  ThemeToggle,
  ToggleGroup,
  ToggleGroupItem,
  UserMenu,
  WorkspaceSwitcher,
  toast,
  type Crumb,
  type NavGroup,
} from "@hey-jairus/ui"
import { SAMPLE_LOGO, TopbarActions } from "../kit"
import { Spec } from "../spec"
import { Act, FormColumn, Gap, later, navigate, useHeaderAction, type MockApp, type MockContext, type Screen } from "./mock-kit"

const SCREENS: Screen[] = [
  { id: "sign-in", path: "/sign-in", label: "Sign in", group: "Signed out", shell: false },
  { id: "forgot", path: "/forgot-password", label: "Forgot password", group: "Signed out", shell: false },
  { id: "reset", path: "/reset-password", label: "Reset password", group: "Signed out", shell: false },
  { id: "overview", path: "/overview", label: "Overview", group: "Console", shell: true },
  { id: "subscribers", path: "/subscribers", label: "Subscribers", group: "Console", shell: true },
  { id: "subscriber", path: "/subscribers/jairus", label: "Subscriber: Jairus", group: "Console", shell: true },
  { id: "staff", path: "/staff", label: "Staff", group: "Access", shell: true },
  { id: "roles", path: "/roles", label: "Roles", group: "Access", shell: true },
  { id: "role", path: "/roles/support", label: "Role: Support", group: "Access", shell: true },
  { id: "permissions", path: "/permissions", label: "Permissions", group: "Access", shell: true },
  { id: "audit", path: "/audit", label: "Audit log", group: "Access", shell: true },
  { id: "system", path: "/system-setup", label: "System setup", group: "System", shell: true },
  { id: "profile", path: "/settings/profile", label: "Profile", group: "System", shell: true },
]

const ME = { name: "Sam Patel", email: "sam@jairus.test" }
const write = (role: string) => role === "super_admin"

// ── Sample data ─────────────────────────────────────────────────────────────────────────
type SubStatus = "active" | "trialing" | "past_due" | "canceled" | "deleted"
const STATUS: Record<SubStatus, { label: string; variant: "success" | "info" | "warning" | "neutral" | "destructive" }> = {
  active: { label: "Active", variant: "success" },
  trialing: { label: "Trial", variant: "info" },
  past_due: { label: "Past due", variant: "warning" },
  canceled: { label: "Canceled", variant: "neutral" },
  deleted: { label: "Deleted", variant: "destructive" },
}
const SUBSCRIBERS: { id: string; name: string; slug: string; plan: string; status: SubStatus; members: number; created: string }[] = [
  { id: "jairus", name: "Jairus", slug: "jairus", plan: "Pro", status: "active", members: 4, created: "Mar 2030" },
  { id: "north", name: "Northwind", slug: "northwind", plan: "Basic", status: "past_due", members: 3, created: "Apr 2030" },
  { id: "globex", name: "Globex", slug: "globex", plan: "Pro", status: "trialing", members: 7, created: "Jan 2031" },
  { id: "initech", name: "Initech", slug: "initech", plan: "Free", status: "canceled", members: 1, created: "Sep 2030" },
  { id: "umbrella", name: "Umbrella Corp", slug: "umbrella-corp", plan: "Basic", status: "deleted", members: 2, created: "Feb 2030" },
]
const STAFF = [
  { name: "Sam Patel", email: "sam@jairus.test", role: "Super admin", since: "Mar 2030", you: true },
  { name: "Lee Wong", email: "lee@jairus.test", role: "Support", since: "May 2030" },
  { name: "Ivy Chen", email: "ivy@jairus.test", role: "Support", since: "Dec 2030" },
]
const ROLES = [
  { name: "super_admin", label: "Super admin", description: "Every permission, including those added later.", staff: 1, system: true, permissions: "All" },
  { name: "support", label: "Support", description: "Opens every admin screen read-only and changes nothing.", staff: 2, system: false, permissions: "6 permissions" },
]
const PERMISSIONS = [
  { key: "admin:access", label: "Open the admin console", resource: "admin", roles: 2 },
  { key: "subscribers:read", label: "View subscribers", resource: "subscribers", roles: 2 },
  { key: "subscription:manage", label: "Change plans and cancellations", resource: "subscription", roles: 1 },
  { key: "user:suspend", label: "Suspend and unsuspend users", resource: "user", roles: 1 },
  { key: "staff:read", label: "View staff", resource: "staff", roles: 2 },
  { key: "staff:write", label: "Add and change staff", resource: "staff", roles: 1 },
  { key: "roles:read", label: "View roles", resource: "roles", roles: 2 },
  { key: "roles:write", label: "Create and edit roles", resource: "roles", roles: 1 },
  { key: "permissions:read", label: "View permissions", resource: "permissions", roles: 2 },
  { key: "permissions:write", label: "Create and edit permissions", resource: "permissions", roles: 1 },
  { key: "audit:read", label: "Read the audit log", resource: "audit", roles: 2 },
]
const SUPPORT_GRANTS = new Set(["admin:access", "roles:read", "staff:read", "permissions:read", "audit:read", "subscribers:read"])
// `kind` is the audit row's actor kind (AuditActorKind: staff, user, system), what the filter reads.
type ActorKind = "staff" | "user" | "system"
const AUDIT: { id: string; action: string; target: string; actor: string; kind: ActorKind; when: string }[] = [
  { id: "e8", action: "Plan override granted: Pro, 30 days", target: "Northwind", actor: "Sam Patel", kind: "staff", when: "2 min ago" },
  { id: "e7", action: "Subscriber viewed", target: "Jairus", actor: "Lee Wong", kind: "staff", when: "1 h ago" },
  { id: "e6", action: "Invitation accepted", target: "Jairus", actor: "chen@jairus.test", kind: "user", when: "4 h ago" },
  { id: "e5", action: "Staff role granted: support", target: "ivy@jairus.test", actor: "Sam Patel", kind: "staff", when: "Yesterday" },
  { id: "e4", action: "User suspended", target: "spam@example.test", actor: "Lee Wong", kind: "staff", when: "Yesterday" },
  { id: "e3", action: "Organizations purged: 2", target: "Maintenance", actor: "System", kind: "system", when: "Today 03:00" },
  { id: "e2", action: "Organization deleted", target: "Umbrella Corp", actor: "owner (portal)", kind: "user", when: "3 days ago" },
  { id: "e1", action: "Signed in", target: "Admin console", actor: "Sam Patel", kind: "staff", when: "3 days ago" },
]
const ACTOR_KINDS: { value: "all" | ActorKind; label: string }[] = [
  { value: "all", label: "Everyone" },
  { value: "staff", label: "Staff" },
  { value: "user", label: "Members" },
  { value: "system", label: "System" },
]
const ORG_MEMBERS = [
  { name: "Ana Silva", email: "ana@jairus.test", role: "Owner", status: "active" },
  { name: "Ben Okafor", email: "ben@jairus.test", role: "Admin", status: "active" },
  { name: "Chen Wei", email: "chen@jairus.test", role: "Member", status: "suspended" },
  { name: "Dana Ruiz", email: "dana@jairus.test", role: "Member", status: "active" },
]

const NAV: NavGroup[] = [
  { items: [{ label: "Overview", href: "/overview", icon: <Activity /> }] },
  { label: "Customers", items: [{ label: "Subscribers", href: "/subscribers", icon: <Building2 />, badge: 128 }] },
  {
    label: "Access",
    items: [
      { label: "Staff", href: "/staff", icon: <Users /> },
      { label: "Roles", href: "/roles", icon: <ShieldCheck /> },
      { label: "Permissions", href: "/permissions", icon: <KeyRound /> },
      { label: "Audit log", href: "/audit", icon: <FileClock /> },
    ],
  },
]

const anchor = (path: string, label: ReactNode) => (
  <a
    className="font-medium text-foreground hover:underline"
    href={path}
    onClick={(e) => {
      e.preventDefault()
      navigate(path)
    }}
  >
    {label}
  </a>
)

function Shell({ path, crumbs, role, children }: { path: string; crumbs: Crumb[]; role: string; children: ReactNode }) {
  return (
    <AppShell
      className="h-full"
      currentPath={path}
      brand={<BrandLockup name="Jairus" logo={SAMPLE_LOGO} href="#" tag="Admin" />}
      brandMark={<BrandLockup name="Jairus" logo={SAMPLE_LOGO} href="#" compact />}
      context={
        <Spec kind="slot" note="context · console label, production warning-toned">
          <WorkspaceSwitcher current={{ id: "prod", name: "Admin console", description: "Production", tone: "warning", mark: <Server /> }} />
        </Spec>
      }
      nav={NAV}
      secondaryNav={[{ label: "System setup", href: "/system-setup", icon: <Wrench /> }]}
      breadcrumbs={crumbs}
      search={
        <Spec kind="slot" note="search · SearchTrigger" inline>
          <SearchTrigger onOpen={() => toast("The command menu opens here.")} placeholder="Search subscribers…" />
        </Spec>
      }
      actions={
        <Spec kind="slot" note="actions" inline align="end" className="flex items-center gap-1">
          <TopbarActions />
        </Spec>
      }
      footer={<UserMenu name={ME.name} email={ME.email} signOutAction={async () => void navigate("/sign-in")} items={[{ label: "Profile", href: "/settings/profile", icon: <UserRound /> }]} />}
    >
      <PageContent>
        {/* The page header first, then the read-only notice for Support. */}
        {Children.toArray(children)[0]}
        {write(role) ? null : <Alert variant="info" title="Read-only: you are signed in as Support" />}
        {Children.toArray(children).slice(1)}
      </PageContent>
    </AppShell>
  )
}

function Overview({ role }: { role: string }) {
  return (
    <Shell path="/overview" role={role} crumbs={[{ label: "Overview" }]}>
      <PageHeader title="Overview" description="The state of the product today." />
      <StatGroup>
        <StatCard label="Subscribers" value="128" change={{ value: "6 this week", direction: "up" }} />
        <StatCard label="Paying" value="74" hint="58% of subscribers" />
        <StatCard label="Past due" value="3" change={{ value: "1 since yesterday", direction: "up", good: false }} />
        <StatCard label="Staff" value="3" />
      </StatGroup>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Needs attention</CardTitle>
            <CardDescription>Subscriptions whose last payment failed, and trials ending.</CardDescription>
            <CardAction>
              <Act icon={<Building2 />} label="Open subscribers" size="sm" onClick={() => navigate("/subscribers")} />
            </CardAction>
          </CardHeader>
          <CardContent>
            <ul className="grid divide-y">
              {SUBSCRIBERS.filter((s) => s.status === "past_due" || s.status === "trialing").map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="grid min-w-0 leading-tight">
                    {anchor(`/subscribers/${s.id}`, s.name)}
                    <span className="truncate text-sm text-muted-foreground">
                      {s.plan} · {s.members} members
                    </span>
                  </div>
                  <Badge variant={STATUS[s.status].variant}>{STATUS[s.status].label}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>The newest audit entries.</CardDescription>
            <CardAction>
              <Act icon={<FileClock />} label="Open the audit log" size="sm" onClick={() => navigate("/audit")} />
            </CardAction>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-64 pr-3" tabIndex={0} role="region" aria-label="Recent activity">
              <ol className="grid gap-4">
                {AUDIT.map((e) => (
                  <li key={e.id} className="grid grid-cols-[auto_1fr] gap-x-3">
                    <span aria-hidden className="mt-1.5 size-2 rounded-full bg-primary" />
                    <span className="grid gap-0.5">
                      <span className="font-medium">{e.action}</span>
                      <span className="text-sm text-muted-foreground">
                        {e.target} · {e.actor} · {e.when}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </Shell>
  )
}

function Subscribers({ role }: { role: string }) {
  return (
    <Shell path="/subscribers" role={role} crumbs={[{ label: "Customers" }, { label: "Subscribers" }]}>
      <PageHeader title="Subscribers" description="Every organization, its plan and its subscription." />
      <ListWorkspace
        search={{ placeholder: "Search", label: "Search subscribers by name or slug" }}
        filters={
          <Select defaultValue="all">
            <SelectTrigger size="sm" className="w-40" aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {Object.entries(STATUS).map(([id, s]) => (
                <SelectItem key={id} value={id}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        isEmpty={false}
        empty={{ icon: <Building2 />, title: "No subscribers match", description: "Try another name or status." }}
        pagination={{ page: 1, pageCount: 26, href: (p) => `?page=${p}`, summary: "5 of 128 subscribers" }}
      >
        <DataTable
          caption="Subscribers"
          rows={SUBSCRIBERS}
          rowKey={(s) => s.id}
          rowLabel={(s) => s.name}
          columns={[
            {
              key: "name",
              header: "Organization",
              phone: "primary",
              cell: (s) => (
                <div className="grid leading-tight">
                  {anchor(`/subscribers/${s.id}`, s.name)}
                  <span className="text-sm text-muted-foreground">{s.slug}</span>
                </div>
              ),
            },
            { key: "plan", header: "Plan", phone: "meta", cell: (s) => s.plan },
            { key: "status", header: "Status", phone: "secondary", cell: (s) => <Badge variant={STATUS[s.status].variant}>{STATUS[s.status].label}</Badge> },
            { key: "members", header: "Members", phone: "meta", align: "end", cell: (s) => <span className="tabular-nums">{s.members}</span> },
            { key: "created", header: "Created", phone: "hidden", cell: (s) => <span className="text-muted-foreground">{s.created}</span> },
          ]}
          actions={(s) => [{ label: "Open", icon: <Building2 />, href: `/subscribers/${s.id}` }]}
        />
      </ListWorkspace>
    </Shell>
  )
}

const OVERRIDE_PLANS = [
  { value: "free", label: "Free", hint: "1 seat" },
  { value: "basic", label: "Basic", hint: "3 seats, export" },
  { value: "pro", label: "Pro", hint: "10 seats, export, support" },
]
const DURATIONS = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "none", label: "No end" },
  { value: "custom", label: "Custom" },
]

function OverrideDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [pending, setPending] = useState(false)
  const [duration, setDuration] = useState("30")
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Grant a plan override</DialogTitle>
          <DialogDescription>Jairus gets this plan regardless of its subscription. Recorded in the audit log.</DialogDescription>
        </DialogHeader>
        <form
          id="override-form"
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            setPending(true)
            await later(null)
            setPending(false)
            onOpenChange(false)
            toast.success("Override granted", { description: "Jairus is on Pro for 30 days." })
          }}
        >
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 text-sm font-medium">Plan</legend>
            <RadioGroup name="plan" defaultValue="pro" aria-label="Plan" className="grid gap-2 sm:grid-cols-3">
              {OVERRIDE_PLANS.map((plan) => (
                <Label
                  key={plan.value}
                  htmlFor={`override-${plan.value}`}
                  className="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 font-normal transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent/40"
                >
                  <RadioGroupItem id={`override-${plan.value}`} value={plan.value} className="mt-0.5" />
                  <span className="grid gap-0.5">
                    <span className="font-medium">{plan.label}</span>
                    <span className="text-xs text-muted-foreground">{plan.hint}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 text-sm font-medium">Duration</legend>
            <ToggleGroup type="single" variant="outline" size="sm" aria-label="Duration" value={duration} onValueChange={(v) => v && setDuration(v)} className="flex-wrap">
              {DURATIONS.map((d) => (
                <ToggleGroupItem key={d.value} value={d.value}>
                  {d.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {duration === "custom" ? (
              <Field name="days" label="Days" description="From 1 to 3650.">
                {(p) => <Input type="number" min={1} max={3650} defaultValue={45} className="max-w-32" {...p} />}
              </Field>
            ) : (
              <input type="hidden" name="days" value={duration === "none" ? "" : duration} />
            )}
          </fieldset>
          <Field name="reason" label="Reason" description="Required. Shown in the audit log.">
            {(p) => <Textarea required placeholder="Goodwill after the outage on 3 Feb" {...p} />}
          </Field>
        </form>
        <DialogFooter>
          <Button type="submit" form="override-form" loading={pending}>
            Grant override
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Subscriber({ role }: { role: string }) {
  const [overriding, setOverriding] = useState(false)
  const can = write(role)
  return (
    <Shell path="/subscribers" role={role} crumbs={[{ label: "Subscribers", href: "/subscribers" }, { label: "Jairus" }]}>
      <PageHeader title="Jairus" description="jairus · created March 2030 · 4 members" />
      <Alert variant="info" title="Opening a subscriber is recorded in the audit log" />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid min-w-0 gap-6">
      <SectionCard
        title="Subscription"
        description="Pro · Active · renews 1 February 2031"
        action={
          can ? (
            <Spec kind="plan" note="override and cancel need subscription:manage" inline>
              <Act icon={<CreditCard />} label="Grant plan override" onClick={() => setOverriding(true)} />
            </Spec>
          ) : undefined
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1">
            <span className="text-sm text-muted-foreground">Plan override</span>
            <span>None</span>
          </div>
          <div className="flex items-center gap-3">
            <Switch id="cancel-at-end" disabled={!can} onCheckedChange={(on) => toast(on ? "Cancels at the end of the period" : "Renews as usual")} />
            <Label htmlFor="cancel-at-end">Cancel at the end of the period</Label>
          </div>
        </div>
      </SectionCard>
      <SectionCard title="Members" description="Suspending signs a person out everywhere and blocks sign-in.">
        <DataTable
          caption="Members of Jairus"
          rows={ORG_MEMBERS}
          rowKey={(m) => m.email}
          rowLabel={(m) => m.name}
          columns={[
            {
              key: "name",
              header: "Member",
              phone: "primary",
              cell: (m) => (
                <div className="grid leading-tight">
                  <span className="font-medium">{m.name}</span>
                  <span className="text-sm text-muted-foreground">{m.email}</span>
                </div>
              ),
            },
            { key: "role", header: "Role", phone: "meta", cell: (m) => m.role },
            { key: "status", header: "Status", phone: "secondary", cell: (m) => (m.status === "active" ? <Badge variant="success">Active</Badge> : <Badge variant="destructive">Suspended</Badge>) },
          ]}
          actions={(m) =>
            can
              ? [
                  m.status === "active"
                    ? { label: "Suspend user", icon: <Ban />, destructive: true, onSelect: () => toast(`Suspended ${m.name}`, { description: "In the app: a reason is required first." }) }
                    : { label: "Unsuspend user", icon: <CircleCheck />, onSelect: () => toast.success(`${m.name} can sign in again`) },
                ]
              : []
          }
        />
        <Gap>no admin read model lists one organization&apos;s members (only `SubscriberRepo.listAll`). Add a subscriber-detail read port before this page is built.</Gap>
      </SectionCard>
      </div>
      <aside className="grid gap-6" aria-label="About this subscriber">
        <Card>
          <CardHeader>
            <CardTitle>At a glance</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-1">
              {[
                ["Plan", "Pro"],
                ["Status", <Badge key="s" variant="success">Active</Badge>],
                ["Members", "4"],
                ["Created", "March 2030"],
                ["Renews", "1 February 2031"],
              ].map(([term, value]) => (
                <div key={String(term)} className="grid gap-0.5">
                  <dt className="text-sm text-muted-foreground">{term}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Activity</CardTitle>
            <CardDescription>This organization&apos;s audit entries.</CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea maxHeight="md" role="region" aria-label="Subscriber activity">
              <ol className="grid gap-3">
                {AUDIT.filter((e) => e.target === "Jairus").map((e) => (
                  <li key={e.id} className="grid gap-0.5">
                    <span className="font-medium">{e.action}</span>
                    <span className="text-sm text-muted-foreground">
                      {e.actor} · {e.when}
                    </span>
                  </li>
                ))}
              </ol>
            </ScrollArea>
          </CardContent>
        </Card>
      </aside>
      </div>
      <OverrideDialog open={overriding} onOpenChange={setOverriding} />
    </Shell>
  )
}

function StaffDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [pending, setPending] = useState(false)
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a staff member</DialogTitle>
          <DialogDescription>Creates their account and emails them a link to set their own password.</DialogDescription>
        </DialogHeader>
        <form
          id="staff-form"
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            setPending(true)
            await later(null)
            setPending(false)
            onOpenChange(false)
            toast.success("Staff member added. A set-password link is on its way.")
          }}
        >
          <Field name="name" label="Name">
            {(p) => <Input required {...p} />}
          </Field>
          <Field name="email" label="Email">
            {(p) => <Input type="email" required {...p} />}
          </Field>
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 text-sm font-medium">Role</legend>
            <RadioGroup name="role" defaultValue="support" aria-label="Role" className="gap-2">
              {ROLES.map((r) => (
                <Label
                  key={r.name}
                  htmlFor={`staff-${r.name}`}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent/40"
                >
                  <RadioGroupItem id={`staff-${r.name}`} value={r.name} className="mt-0.5" />
                  <span className="grid gap-0.5">
                    <span className="font-medium">{r.label}</span>
                    <span className="text-sm text-muted-foreground">{r.description}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </fieldset>
        </form>
        <DialogFooter>
          <Button type="submit" form="staff-form" loading={pending}>
            Add staff member
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Staff({ role }: { role: string }) {
  const [adding, setAdding] = useState(false)
  const can = write(role)
  const header = useHeaderAction(can ? { label: "Add staff member", icon: <UserPlus />, onSelect: () => setAdding(true) } : null)
  return (
    <Shell path="/staff" role={role} crumbs={[{ label: "Access" }, { label: "Staff" }]}>
      <PageHeader title="Staff" description="People who can open this console, and their role." {...header} />
      <ListWorkspace search={{ placeholder: "Search staff" }} isEmpty={false} empty={null}>
        <DataTable
          caption="Staff"
          rows={STAFF}
          rowKey={(s) => s.email}
          rowLabel={(s) => s.name}
          columns={[
            {
              key: "name",
              header: "Name",
              phone: "primary",
              cell: (s) => (
                <div className="grid leading-tight">
                  <span className="font-medium">
                    {s.name}
                    {s.you ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                  </span>
                  <span className="text-sm text-muted-foreground">{s.email}</span>
                </div>
              ),
            },
            { key: "role", header: "Role", phone: "secondary", cell: (s) => s.role },
            { key: "since", header: "Since", phone: "meta", cell: (s) => <span className="text-muted-foreground">{s.since}</span> },
          ]}
          actions={(s) =>
            can && !s.you
              ? [
                  { label: "Change role", icon: <ShieldCheck />, onSelect: () => toast(`Change ${s.name}'s role`) },
                  { label: "Remove staff access", icon: <Trash2 />, destructive: true, onSelect: () => toast(`Removed ${s.name}'s staff access`) },
                ]
              : []
          }
        />
      </ListWorkspace>
      <StaffDialog open={adding} onOpenChange={setAdding} />
    </Shell>
  )
}

function Roles({ role }: { role: string }) {
  const can = write(role)
  const header = useHeaderAction(can ? { label: "Create role", icon: <Plus />, onSelect: () => toast("New role: name and label, then its permissions") } : null)
  return (
    <Shell path="/roles" role={role} crumbs={[{ label: "Access" }, { label: "Roles" }]}>
      <PageHeader title="Roles" description="What each staff role may do." {...header} />
      <Spec kind="plugin" note="a plugin adds roles that hold only its own permissions">
        <ListWorkspace isEmpty={false} empty={null}>
          <DataTable
            caption="Roles"
            rows={ROLES}
            rowKey={(r) => r.name}
            rowLabel={(r) => r.label}
            columns={[
              {
                key: "label",
                header: "Role",
                phone: "primary",
                cell: (r) => (
                  <div className="grid leading-tight">
                    {r.system ? <span className="font-medium">{r.label}</span> : anchor(`/roles/${r.name}`, r.label)}
                    <span className="text-sm text-muted-foreground">{r.description}</span>
                  </div>
                ),
              },
              { key: "permissions", header: "Permissions", phone: "meta", cell: (r) => r.permissions },
              { key: "staff", header: "Staff", phone: "meta", align: "end", cell: (r) => <span className="tabular-nums">{r.staff}</span> },
              { key: "system", header: "Kind", phone: "secondary", cell: (r) => (r.system ? <Badge variant="outline">System</Badge> : "Custom") },
            ]}
            actions={(r) => (r.system ? [] : [{ label: "Edit permissions", icon: <Pencil />, href: `/roles/${r.name}` }])}
          />
        </ListWorkspace>
      </Spec>
    </Shell>
  )
}

function RoleDetail({ role }: { role: string }) {
  const can = write(role)
  const [saving, setSaving] = useState(false)
  const resources = [...new Set(PERMISSIONS.map((p) => p.resource))]
  return (
    <Shell path="/roles" role={role} crumbs={[{ label: "Roles", href: "/roles" }, { label: "Support" }]}>
      <PageHeader title="Support" description="Opens every admin screen read-only and changes nothing. 2 staff." />
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          setSaving(true)
          await later(null)
          setSaving(false)
          toast.success("Role saved", { description: "The change applies at each staff member's next request." })
        }}
      >
        {resources.map((resource) => (
          <SectionCard key={resource} title={resource[0]!.toUpperCase() + resource.slice(1)}>
            <div className="grid gap-3">
              {PERMISSIONS.filter((p) => p.resource === resource).map((p) => (
                <label key={p.key} className="flex items-start gap-3">
                  <Checkbox defaultChecked={SUPPORT_GRANTS.has(p.key)} disabled={!can || p.key === "admin:access"} className="mt-0.5" />
                  <span className="grid leading-tight">
                    <span>{p.label}</span>
                    <span className="font-mono text-xs text-muted-foreground">{p.key}</span>
                  </span>
                </label>
              ))}
            </div>
          </SectionCard>
        ))}
        {can ? (
          <div>
            <Act type="submit" icon={<Save />} label="Save role" variant="primary" loading={saving} />
          </div>
        ) : null}
      </form>
    </Shell>
  )
}

function Permissions({ role }: { role: string }) {
  const can = write(role)
  const header = useHeaderAction(can ? { label: "Create permission", icon: <Plus />, onSelect: () => toast("New permission: key (resource:action), label") } : null)
  return (
    <Shell path="/permissions" role={role} crumbs={[{ label: "Access" }, { label: "Permissions" }]}>
      <PageHeader title="Permissions" description="The catalog roles are built from. Core permissions cannot be deleted." {...header} />
      <ListWorkspace search={{ placeholder: "Search permissions" }} isEmpty={false} empty={null}>
        <DataTable
          caption="Permissions"
          rows={PERMISSIONS}
          rowKey={(p) => p.key}
          rowLabel={(p) => p.key}
          columns={[
            {
              key: "key",
              header: "Permission",
              phone: "primary",
              cell: (p) => (
                <div className="grid leading-tight">
                  <span className="font-mono text-sm font-medium">{p.key}</span>
                  <span className="text-sm text-muted-foreground">{p.label}</span>
                </div>
              ),
            },
            { key: "resource", header: "Resource", phone: "meta", cell: (p) => p.resource },
            { key: "roles", header: "Roles", phone: "meta", align: "end", cell: (p) => <span className="tabular-nums">{p.roles}</span> },
          ]}
        />
      </ListWorkspace>
    </Shell>
  )
}

/** The audit filter's date range (AuditFilter.from / .to): a short form beside its trigger. */
function DateRange({ label, onApply }: { label: string; onApply: (label: string) => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Date range: ${label}`}>
          <CalendarRange />
          <span className="hidden sm:inline">{label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Date range" className="grid w-72 gap-4">
        <p className="text-sm font-medium">Show events between</p>
        <div className="grid grid-cols-2 gap-3">
          <Field name="from" label="From">
            {(p) => <Input type="date" size="sm" defaultValue="2031-01-01" {...p} />}
          </Field>
          <Field name="to" label="To">
            {(p) => <Input type="date" size="sm" defaultValue="2031-01-31" {...p} />}
          </Field>
        </div>
        <div className="flex justify-end gap-2 border-t pt-3">
          <PopoverClose asChild>
            <Button size="sm" variant="ghost" onClick={() => onApply("Any time")}>
              Any time
            </Button>
          </PopoverClose>
          <PopoverClose asChild>
            <Button size="sm" onClick={() => onApply("1–31 Jan")}>
              Apply
            </Button>
          </PopoverClose>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function Audit({ role }: { role: string }) {
  const [kind, setKind] = useState<"all" | ActorKind>("all")
  const [range, setRange] = useState("Any time")
  const rows = kind === "all" ? AUDIT : AUDIT.filter((e) => e.kind === kind)
  return (
    <Shell path="/audit" role={role} crumbs={[{ label: "Access" }, { label: "Audit log" }]}>
      <PageHeader title="Audit log" description="Every change and staff access, newest first." />
      <Spec kind="policy" note="retention.auditRetentionDays: 365" inline>
        <p className="text-sm text-muted-foreground">Entries are kept for 365 days.</p>
      </Spec>
      <Spec kind="plugin" note="a plugin's audit actions appear here">
        <ListWorkspace
          search={{ placeholder: "Search actions" }}
          filters={
            <>
              {/* A segmented control where it fits; the same choice as a compact select on narrow screens. */}
              <ToggleGroup type="single" variant="outline" size="sm" aria-label="Who" value={kind} onValueChange={(v) => v && setKind(v as "all" | ActorKind)} className="hidden md:inline-flex">
                {ACTOR_KINDS.map((k) => (
                  <ToggleGroupItem key={k.value} value={k.value}>
                    {k.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <Select value={kind} onValueChange={(v) => setKind(v as "all" | ActorKind)}>
                <SelectTrigger size="sm" className="w-32 md:hidden" aria-label="Who">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACTOR_KINDS.map((k) => (
                    <SelectItem key={k.value} value={k.value}>
                      {k.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <DateRange label={range} onApply={setRange} />
            </>
          }
          isEmpty={rows.length === 0}
          empty={{ icon: <FileClock />, title: "No matching events", description: "Try another action name or clear the search." }}
          pagination={{ page: 1, pageCount: 12, href: (p) => `?page=${p}`, summary: `${rows.length} of 58 events` }}
        >
          <DataTable
            caption="Audit log"
            rows={rows}
            rowKey={(e) => e.id}
            rowLabel={(e) => `${e.action}, ${e.when}`}
            columns={[
              { key: "action", header: "Action", phone: "primary", cell: (e) => <span className="font-medium">{e.action}</span> },
              { key: "target", header: "Target", phone: "secondary", cell: (e) => e.target },
              { key: "actor", header: "By", phone: "meta", cell: (e) => e.actor },
              { key: "when", header: "When", phone: "meta", align: "end", cell: (e) => <span className="tabular-nums text-muted-foreground">{e.when}</span> },
            ]}
          />
        </ListWorkspace>
      </Spec>
    </Shell>
  )
}

const SERVICES = [
  { name: "Database", detail: "Neon Postgres · migrations current (core 0000_init, product 0001)", icon: <Database className="size-5" />, ok: true },
  { name: "Sign-in", detail: "Neon Auth · email and password; Google for members", icon: <KeyRound className="size-5" />, ok: true },
  { name: "Billing", detail: "Stripe · test mode · webhook verified 2 min ago", icon: <CreditCard className="size-5" />, ok: true },
  { name: "Email", detail: "Resend · not configured: emails are logged", icon: <Mail className="size-5" />, ok: false },
  { name: "Maintenance", detail: "Daily cron · last run 03:00, 2 organizations purged", icon: <Wrench className="size-5" />, ok: true },
]

function SystemSetup({ role }: { role: string }) {
  return (
    <Shell path="/system-setup" role={role} crumbs={[{ label: "System setup" }]}>
      <PageHeader title="System setup" description="How this deployment is configured. Changed in code and environment, not here." />
      <SectionCard title="Services">
        <ul className="grid gap-4">
          {SERVICES.map((s) => (
            <li key={s.name} className="flex items-start gap-3">
              <span aria-hidden className="mt-0.5 text-muted-foreground">
                {s.icon}
              </span>
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="font-medium">{s.name}</span>
                <span className="text-sm text-muted-foreground">{s.detail}</span>
              </span>
              {s.ok ? <Badge variant="success">Working</Badge> : <Badge variant="warning">Not configured</Badge>}
            </li>
          ))}
        </ul>
        <Gap>no health or configuration read port exists; the page needs one (database, auth, Stripe, Resend, the last maintenance run).</Gap>
      </SectionCard>
      <Spec kind="policy" note="branding, plans, policies, features" section="page-sections">
        <SectionCard title="Branding" description="From @product/branding. Change it in code: pnpm jairus check validates it." defaultOpen={false}>
          <dl className="grid gap-3 sm:grid-cols-2">
            {[
              ["Product", "Jairus"],
              ["Palette", "Obsidian Gold"],
              ["Mobile mode", "Responsive"],
              ["Plans", "Free, Basic, Pro"],
              ["Sign-in providers", "Google (portal)"],
              ["Plugins", "None"],
            ].map(([term, value]) => (
              <div key={term} className="grid gap-0.5">
                <dt className="text-sm text-muted-foreground">{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Palette aria-hidden className="size-4" /> Preview every palette in the showcase's Components view.
          </div>
        </SectionCard>
      </Spec>
    </Shell>
  )
}

function Profile({ role }: { role: string }) {
  return (
    <Shell path="/settings/profile" role={role} crumbs={[{ label: "Profile" }]}>
      <PageHeader title="Profile" description="Your staff account." />
      <FormColumn>
      <SectionCard title="Your details">
        <div className="grid max-w-md gap-4">
          <Field name="name" label="Name">
            {(p) => <Input defaultValue={ME.name} {...p} />}
          </Field>
          <Field name="email" label="Email" description="Your sign-in email.">
            {(p) => <Input defaultValue={ME.email} readOnly {...p} />}
          </Field>
          <div>
            <Act icon={<Save />} label="Save name" variant="primary" onClick={() => toast.success("Name saved")} />
          </div>
        </div>
      </SectionCard>
      <SectionCard title="Password">
        <ChangePasswordForm action={async () => later({ notice: "Password changed. Other devices were signed out." })} />
      </SectionCard>
      <SectionCard title="Appearance">
        <div>
          <ThemeToggle />
        </div>
      </SectionCard>
      </FormColumn>
    </Shell>
  )
}

const brand = <BrandLockup name="Jairus" logo={SAMPLE_LOGO} tag="Admin" />

function SignedOut({ screen }: { screen: Screen }) {
  if (screen.id === "forgot") {
    return (
      <AuthLayout className="min-h-full" brand={brand} title="Reset your password" description="We'll email you a link to choose a new one.">
        <ForgotPasswordForm action={async (_, data) => later({ notice: `If ${String(data.get("email") || "that address")} has a staff account, a reset link is on its way.`, values: { email: String(data.get("email") ?? "") } })} signInHref="/sign-in" />
      </AuthLayout>
    )
  }
  if (screen.id === "reset") {
    return (
      <AuthLayout className="min-h-full" brand={brand} title="Choose a new password" description={`For ${ME.email}.`}>
        <ResetPasswordForm action={async () => later({ notice: "Your password was changed, and every other device was signed out." })} token="demo" signInHref="/sign-in" />
      </AuthLayout>
    )
  }
  return (
    <AuthLayout className="min-h-full" brand={brand} title="Staff sign-in" description="For Jairus staff only. Every sign-in is recorded.">
      <SignInForm
        action={async () => {
          await later(null)
          navigate("/overview")
          return {}
        }}
        forgotPasswordHref="/forgot-password"
      />
    </AuthLayout>
  )
}

function Admin({ role, screen }: MockContext) {
  if (!screen.shell) return <SignedOut screen={screen} />
  switch (screen.id) {
    case "overview":
      return <Overview role={role} />
    case "subscribers":
      return <Subscribers role={role} />
    case "subscriber":
      return <Subscriber role={role} />
    case "staff":
      return <Staff role={role} />
    case "roles":
      return <Roles role={role} />
    case "role":
      return <RoleDetail role={role} />
    case "permissions":
      return <Permissions role={role} />
    case "audit":
      return <Audit role={role} />
    case "system":
      return <SystemSetup role={role} />
    default:
      return <Profile role={role} />
  }
}

export const ADMIN: MockApp = {
  screens: SCREENS,
  defaultScreen: "subscribers",
  roles: [
    { id: "super_admin", label: "Signed in: super admin" },
    { id: "support", label: "Signed in: support" },
  ],
  // Admin is web-first: the mobile app mode never applies.
  appMode: false,
  render: (context) => <Admin {...context} />,
}
