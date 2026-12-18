// The Portal view: every screen of the portal (the members' app), with sample data, clickable. Roles
// follow the use cases: billing, export, transfer and delete are the owner's; members and
// invitations are managed by owners and admins; anyone may leave.
import {
  ArrowRightLeft,
  Check,
  CreditCard,
  Download,
  LayoutDashboard,
  LifeBuoy,
  ListFilter,
  LogOut,
  Mail,
  Plus,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react"
import { useState, type ReactNode } from "react"
import {
  Alert,
  AppShell,
  AuthLayout,
  Avatar,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ChangePasswordForm,
  Checkbox,
  ConfirmDialog,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Field,
  ForgotPasswordForm,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Input,
  Label,
  ListWorkspace,
  NotificationBell,
  NotificationList,
  PageContent,
  PageHeader,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  Progress,
  RadioGroup,
  RadioGroupItem,
  BrandLockup,
  ResetPasswordForm,
  VerifyEmailForm,
  SearchTrigger,
  SectionCard,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SignInForm,
  SignUpForm,
  StatCard,
  StatGroup,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ThemeToggle,
  UserMenu,
  WorkspaceSwitcher,
  initialsOf,
  toast,
  type Crumb,
  type NotificationItem,
  type NavGroup,
} from "@hey-jairus/ui"
import { SAMPLE_LOGO, TopbarActions } from "../kit"
import { Spec } from "../spec"
import { Act, FormColumn, Gap, later, navigate, useHeaderAction, type MockApp, type MockContext, type Screen } from "./mock-kit"

type OrgRole = "owner" | "admin" | "member"
const isManager = (role: string) => role === "owner" || role === "admin"

const SCREENS: Screen[] = [
  { id: "sign-in", path: "/sign-in", label: "Sign in", group: "Signed out", shell: false },
  { id: "sign-up", path: "/sign-up", label: "Sign up", group: "Signed out", shell: false },
  { id: "verify-email", path: "/verify-email", label: "Verify email", group: "Signed out", shell: false },
  { id: "forgot", path: "/forgot-password", label: "Forgot password", group: "Signed out", shell: false },
  { id: "reset", path: "/reset-password", label: "Reset password", group: "Signed out", shell: false },
  { id: "invite", path: "/invite", label: "Accept an invitation", group: "Signed out", shell: false },
  { id: "new-org", path: "/organizations/new", label: "Create an organization", group: "Onboarding", shell: false },
  { id: "dashboard", path: "/dashboard", label: "Dashboard", group: "Workspace", shell: true },
  { id: "members", path: "/settings/members", label: "Members", group: "Workspace", shell: true },
  { id: "billing", path: "/billing", label: "Billing", group: "Workspace", shell: true },
  { id: "settings", path: "/settings", label: "Organization settings", group: "Workspace", shell: true },
  { id: "profile", path: "/profile", label: "Profile", group: "Workspace", shell: true },
  { id: "notifications", path: "/notifications", label: "Notifications", group: "Workspace", shell: true },
  { id: "deleted", path: "/organization-deleted", label: "Deleted organization", group: "States", shell: true },
  { id: "not-found", path: "/404", label: "Page not found", group: "States", shell: false },
]

// ── Sample data ─────────────────────────────────────────────────────────────────────────
const ME = { name: "Ana Silva", email: "ana@jairus.test" }
const ORG = { id: "jairus", name: "Jairus" }

interface Member {
  name: string
  email: string
  role: OrgRole
  joined: string
  you?: boolean
}

/** The members as the signed-in user (Ana) sees them, with Ana in the chosen role. */
function membersFor(role: OrgRole): Member[] {
  return [
    { ...ME, role, joined: "Mar 2030", you: true },
    { name: "Ben Okafor", email: "ben@jairus.test", role: role === "owner" ? "admin" : "owner", joined: "Mar 2030" },
    { name: "Chen Wei", email: "chen@jairus.test", role: "member", joined: "Jun 2030" },
    { name: "Dana Ruiz", email: "dana@jairus.test", role: "member", joined: "Nov 2030" },
  ]
}

const INVITATIONS = [{ email: "eve@jairus.test", role: "member", invitedBy: "Ben Okafor", expires: "in 6 days" }]

// Jairus's catalog (branding/src/plans.ts); prices live in Stripe, these are samples.
const PLANS = [
  { id: "free", name: "Free", price: "$0", seats: 1, features: ["1 seat", "Core features"] },
  { id: "basic", name: "Basic", price: "$19", seats: 3, features: ["3 seats", "Data export"] },
  { id: "pro", name: "Pro", price: "$49", seats: 10, features: ["10 seats", "Data export", "Priority support"] },
]
const CURRENT_PLAN = "pro"

const ROLE_LABEL: Record<OrgRole, string> = { owner: "Owner", admin: "Admin", member: "Member" }

// ── The member space ─────────────────────────────────────────────────────────────────────
const NAV: NavGroup[] = [
  {
    items: [
      { label: "Dashboard", href: "/dashboard", icon: <LayoutDashboard /> },
      { label: "Members", href: "/settings/members", icon: <Users />, badge: 4 },
      { label: "Billing", href: "/billing", icon: <CreditCard /> },
    ],
  },
]

function Shell({ path, crumbs, children, unread = 2 }: { path: string; crumbs: Crumb[]; children: ReactNode; unread?: number }) {
  return (
    <AppShell
      className="h-full"
      currentPath={path}
      brand={<BrandLockup name="Jairus" logo={SAMPLE_LOGO} href="#" />}
      brandMark={<BrandLockup name="Jairus" logo={SAMPLE_LOGO} href="#" compact />}
      context={
        <Spec kind="slot" note="context · WorkspaceSwitcher">
          <WorkspaceSwitcher
            current={{ id: ORG.id, name: ORG.name, description: "Pro" }}
            workspaces={[
              { id: ORG.id, name: ORG.name, description: "Pro", href: "/dashboard" },
              { id: "personal", name: "Ana Silva", description: "Free · Personal", href: "/dashboard" },
              { id: "north", name: "Northwind", description: "Basic", href: "/dashboard" },
            ]}
            actions={[{ label: "Create organization", href: "/organizations/new", icon: <Plus /> }]}
            label="Organizations"
          />
        </Spec>
      }
      nav={NAV}
      secondaryNav={[
        { label: "Settings", href: "/settings", icon: <Settings /> },
        { label: "Help & support", href: "/help", icon: <LifeBuoy /> },
      ]}
      breadcrumbs={crumbs}
      search={
        <Spec kind="slot" note="search · SearchTrigger" inline>
          <SearchTrigger onOpen={() => toast("The command menu opens here.")} />
        </Spec>
      }
      actions={
        <Spec kind="slot" note="actions" inline align="end" className="flex items-center gap-1">
          <TopbarActions>
            <NotificationBell unread={unread} href="/notifications" />
          </TopbarActions>
        </Spec>
      }
      footer={<UserMenu name={ME.name} email={ME.email} signOutAction={async () => void navigate("/sign-in")} items={[{ label: "Profile", href: "/profile", icon: <UserRound /> }]} />}
    >
      <PageContent>{children}</PageContent>
    </AppShell>
  )
}

/** A member's name that previews them on hover or focus. The preview repeats what the members page
 *  shows, so it is never the only way to see it (touch screens have no hover). */
function MemberName({ member }: { member: Member }) {
  return (
    <HoverCard openDelay={250}>
      <HoverCardTrigger
        href="/settings/members"
        className="truncate font-medium text-foreground underline-offset-4 hover:underline"
        onClick={(e) => {
          e.preventDefault()
          navigate("/settings/members")
        }}
      >
        {member.name}
      </HoverCardTrigger>
      <HoverCardContent align="start" className="grid gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={member.name} initials={initialsOf(member.name)} />
          <div className="grid min-w-0 leading-tight">
            <span className="truncate font-medium">{member.name}</span>
            <span className="truncate text-sm text-muted-foreground">{member.email}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="outline">{ROLE_LABEL[member.role]}</Badge>
          <span>Joined {member.joined}</span>
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}

/** Seats used against the plan's limit: the number first, the bar as its picture. */
function SeatUsage({ used, limit }: { used: number; limit: number }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">Seats</span>
        <span className="tabular-nums text-muted-foreground">
          {used} of {limit} used
        </span>
      </div>
      <Progress aria-label="Seats used" value={used} max={limit} />
    </div>
  )
}

function Dashboard({ role }: { role: OrgRole }) {
  const members = membersFor(role)
  return (
    <Shell path="/dashboard" crumbs={[{ label: ORG.name, href: "/dashboard" }, { label: "Dashboard" }]}>
      <PageHeader title="Good morning, Ana" description={`${ORG.name} · ${ROLE_LABEL[role]}`} />
      <StatGroup>
        <StatCard label="Members" value="4" change={{ value: "1 this month", direction: "up" }} />
        <StatCard label="Seats used" value="4 / 10" hint="Pro plan" />
        <StatCard label="Pending invitations" value={isManager(role) ? "1" : "—"} hint={isManager(role) ? "Expires in 6 days" : "Visible to owners and admins"} />
      </StatGroup>
      <div className="grid items-start gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Your team</CardTitle>
            <CardDescription>The people in {ORG.name}.</CardDescription>
            <CardAction>
              <Act icon={<Users />} label="Open members" size="sm" onClick={() => navigate("/settings/members")} />
            </CardAction>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-1">
              {members.map((m) => (
                <li key={m.email} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-1.5">
                  <Avatar name={m.name} initials={initialsOf(m.name)} size="sm" />
                  <div className="grid min-w-0 flex-1 leading-tight">
                    <span className="flex min-w-0 items-baseline gap-1">
                      <MemberName member={m} />
                      {m.you ? <span className="shrink-0 text-muted-foreground">(you)</span> : null}
                    </span>
                    <span className="truncate text-sm text-muted-foreground">{m.email}</span>
                  </div>
                  <Badge variant="outline" className="shrink-0">
                    {ROLE_LABEL[m.role]}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Plan</CardTitle>
            <CardDescription>Renews on 1 February 2031.</CardDescription>
            <CardAction>
              <Act icon={<CreditCard />} label="Open billing" size="sm" onClick={() => navigate("/billing")} />
            </CardAction>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid gap-1">
              <div className="flex items-center gap-2">
                <p className="font-heading text-3xl font-semibold">Pro</p>
                <Badge variant="success">Active</Badge>
              </div>
              <p className="text-muted-foreground">10 seats, data export and priority support.</p>
            </div>
            <Spec kind="plan" note="seats: free 1, basic 3, pro 10 (members + pending invitations)">
              <SeatUsage used={4} limit={10} />
            </Spec>
          </CardContent>
        </Card>
      </div>
      <Gap>a dashboard is product-specific. The starter ships this summary; a product replaces it with its own home page.</Gap>
    </Shell>
  )
}

const INVITE_ROLES = [
  { value: "member", label: "Member", hint: "Uses the workspace and sees the team." },
  { value: "admin", label: "Admin", hint: "Also invites, removes and changes members." },
]

function InviteDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [pending, setPending] = useState(false)
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite a member</DialogTitle>
          <DialogDescription>They get an email with a link that expires in 7 days.</DialogDescription>
        </DialogHeader>
        <form
          id="invite-form"
          className="grid gap-4"
          onSubmit={async (event) => {
            event.preventDefault()
            setPending(true)
            await later(null)
            setPending(false)
            onOpenChange(false)
            toast.success("Invitation sent", { description: "eve@jairus.test can join as a member." })
          }}
        >
          <Field name="email" label="Email">
            {(p) => <Input type="email" placeholder="name@company.com" required {...p} />}
          </Field>
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 text-sm font-medium">Role</legend>
            <RadioGroup name="role" defaultValue="member" aria-label="Role" className="gap-2">
              {INVITE_ROLES.map((r) => (
                <Label
                  key={r.value}
                  htmlFor={`invite-${r.value}`}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent/40"
                >
                  <RadioGroupItem id={`invite-${r.value}`} value={r.value} className="mt-0.5" />
                  <span className="grid gap-0.5">
                    <span className="font-medium">{r.label}</span>
                    <span className="text-sm text-muted-foreground">{r.hint}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
            <p className="text-sm text-muted-foreground">Ownership is transferred, never invited.</p>
          </fieldset>
        </form>
        <DialogFooter>
          <Button type="submit" form="invite-form" loading={pending}>
            Send invitation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Which roles the members list shows: a short task beside its trigger, so a popover. */
function RoleFilter({ value, onChange }: { value: ReadonlySet<OrgRole>; onChange: (next: Set<OrgRole>) => void }) {
  const all = value.size === 3
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" aria-label={all ? "Filter by role" : `Filter by role: ${value.size} selected`}>
          <ListFilter />
          <span className="hidden sm:inline">Role</span>
          {all ? null : (
            <Badge variant="neutral" className="tabular-nums">
              {value.size}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Filter by role" className="grid w-60 gap-3">
        <p className="text-sm font-medium">Show roles</p>
        {(Object.keys(ROLE_LABEL) as OrgRole[]).map((r) => (
          <div key={r} className="flex items-center gap-2">
            <Checkbox
              id={`role-filter-${r}`}
              checked={value.has(r)}
              onCheckedChange={(on) => {
                const next = new Set(value)
                if (on) next.add(r)
                else next.delete(r)
                onChange(next)
              }}
            />
            <Label htmlFor={`role-filter-${r}`} className="font-normal">
              {ROLE_LABEL[r]}
            </Label>
          </div>
        ))}
        <div className="flex justify-end border-t pt-3">
          <PopoverClose asChild>
            <Button size="sm" variant="ghost" onClick={() => onChange(new Set(["owner", "admin", "member"]))}>
              Show all
            </Button>
          </PopoverClose>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function Members({ role }: { role: OrgRole }) {
  const [inviting, setInviting] = useState(false)
  const [roles, setRoles] = useState<Set<OrgRole>>(() => new Set(["owner", "admin", "member"]))
  const manager = isManager(role)
  const members = membersFor(role).filter((m) => roles.has(m.role))
  const header = useHeaderAction(manager ? { label: "Invite member", icon: <UserPlus />, onSelect: () => setInviting(true) } : null)
  return (
    <Shell path="/settings/members" crumbs={[{ label: ORG.name, href: "/dashboard" }, { label: "Members" }]}>
      <PageHeader title="Members" description={`People in ${ORG.name} and what they can do.`} {...header} />
      <Tabs defaultValue="members">
        <TabsList>
          <TabsTrigger value="members">Members (4)</TabsTrigger>
          {manager ? <TabsTrigger value="invitations">Invitations (1)</TabsTrigger> : null}
        </TabsList>
        <TabsContent value="members" className="pt-4">
          <ListWorkspace
            search={{ placeholder: "Search members" }}
            filters={<RoleFilter value={roles} onChange={setRoles} />}
            isEmpty={members.length === 0}
            empty={{ icon: <Users />, title: "No members with these roles", description: "Choose more roles in the filter." }}
          >
            <DataTable
              caption="Members"
              rows={members}
              rowKey={(m) => m.email}
              rowLabel={(m) => m.name}
              columns={[
                {
                  key: "member",
                  header: "Member",
                  phone: "primary",
                  cell: (m) => (
                    <div className="flex items-center gap-3">
                      <Avatar name={m.name} initials={initialsOf(m.name)} size="sm" />
                      <div className="grid min-w-0 leading-tight">
                        <span className="flex min-w-0 items-baseline gap-1">
                          <MemberName member={m} />
                          {m.you ? <span className="shrink-0 font-normal text-muted-foreground">(you)</span> : null}
                        </span>
                        <span className="truncate text-sm font-normal text-muted-foreground">{m.email}</span>
                      </div>
                    </div>
                  ),
                },
                { key: "role", header: "Role", phone: "secondary", cell: (m) => ROLE_LABEL[m.role] },
                { key: "joined", header: "Joined", phone: "meta", cell: (m) => <span className="text-muted-foreground">{m.joined}</span> },
              ]}
              actions={(m) => {
                if (m.you) return [{ label: "Leave organization", icon: <LogOut />, destructive: true, onSelect: () => navigate("/settings") }]
                if (!manager || (m.role === "owner" && role !== "owner")) return []
                return [
                  ...(m.role === "owner"
                    ? []
                    : [{ label: m.role === "admin" ? "Make member" : "Make admin", icon: <ShieldCheck />, onSelect: () => toast.success(`${m.name} is now ${m.role === "admin" ? "a member" : "an admin"}`) }]),
                  { label: "Remove from organization", icon: <Trash2 />, destructive: true, onSelect: () => toast(`Removed ${m.name}`, { description: "In the app: confirm first." }) },
                ]
              }}
            />
          </ListWorkspace>
        </TabsContent>
        {manager ? (
          <TabsContent value="invitations" className="pt-4">
            <ListWorkspace isEmpty={false} empty={{ icon: <Mail />, title: "No pending invitations", description: "Invite someone to see it here until they accept." }}>
              <DataTable
                caption="Pending invitations"
                rows={INVITATIONS}
                rowKey={(i) => i.email}
                rowLabel={(i) => i.email}
                columns={[
                  { key: "email", header: "Email", phone: "primary", cell: (i) => <span className="font-medium">{i.email}</span> },
                  { key: "role", header: "Role", phone: "secondary", cell: (i) => ROLE_LABEL[i.role as OrgRole] },
                  { key: "by", header: "Invited by", phone: "meta", cell: (i) => i.invitedBy },
                  { key: "expires", header: "Expires", phone: "meta", cell: (i) => <span className="text-muted-foreground">{i.expires}</span> },
                ]}
                actions={(i) => [{ label: "Revoke invitation", icon: <Trash2 />, destructive: true, onSelect: () => toast(`Revoked the invitation for ${i.email}`) }]}
              />
            </ListWorkspace>
            <Spec kind="policy" note="organization.invitationTtlDays: 7" inline className="mt-3">
              <p className="text-sm text-muted-foreground">Invitations expire after 7 days.</p>
            </Spec>
          </TabsContent>
        ) : null}
      </Tabs>
      <InviteDialog open={inviting} onOpenChange={setInviting} />
    </Shell>
  )
}

function Billing({ role }: { role: OrgRole }) {
  const owner = role === "owner"
  return (
    <Shell path="/billing" crumbs={[{ label: ORG.name, href: "/dashboard" }, { label: "Billing" }]}>
      <PageHeader title="Billing" description="Your plan and seats. Invoices and payment methods are in the billing portal." />
      {owner ? null : <Alert variant="info" title="Only an owner can manage billing" />}
      <Card>
        <CardHeader>
          <CardTitle>Current plan</CardTitle>
          <CardDescription>Renews on 1 February 2031.</CardDescription>
          {owner ? (
            <CardAction>
              <Act icon={<CreditCard />} label="Open the billing portal" onClick={() => toast("Opening the billing portal (Stripe)…")} />
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-2 md:items-end">
          <div className="grid gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-heading text-3xl font-semibold">Pro</p>
              <Badge variant="success">Active</Badge>
            </div>
            <p className="text-muted-foreground">$49 per month, billed monthly</p>
          </div>
          <Spec kind="plan" note="seats: free 1, basic 3, pro 10 (members + pending invitations)">
            <SeatUsage used={4} limit={10} />
          </Spec>
        </CardContent>
      </Card>
      <section aria-labelledby="plans" className="grid gap-4">
        <div className="grid gap-1">
          <h2 id="plans" className="font-heading text-xl font-semibold">
            Plans
          </h2>
          <p className="text-muted-foreground">Upgrades start at once; a downgrade starts at the next renewal.</p>
        </div>
        <Spec kind="plan" note="branding/plans.ts: catalog, features, limits">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {PLANS.map((plan) => {
              const current = plan.id === CURRENT_PLAN
              return (
                <Card key={plan.id} className={current ? "h-full border-primary ring-1 ring-primary" : "h-full"}>
                  <CardHeader>
                    <CardTitle>{plan.name}</CardTitle>
                    <CardDescription>
                      <span className="font-heading text-3xl font-semibold text-foreground">{plan.price}</span> per month
                    </CardDescription>
                    <CardAction>
                      {current ? (
                        <Badge variant="outline">Current plan</Badge>
                      ) : owner ? (
                        <Act
                          icon={<ArrowRightLeft />}
                          label={`Switch to ${plan.name}`}
                          size="sm"
                          onClick={() => toast(plan.id === "free" ? "Opening the billing portal to cancel…" : `Opening Stripe Checkout for ${plan.name}…`)}
                        />
                      ) : null}
                    </CardAction>
                  </CardHeader>
                  <CardContent className="flex-1">
                    <ul className="grid gap-2">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-center gap-2">
                          <Check aria-hidden className="size-4 shrink-0 text-success" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                  <CardFooter className="border-t text-sm text-muted-foreground">
                    {plan.seats === 1 ? "For one person" : `Up to ${plan.seats} seats`}
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        </Spec>
      </section>
    </Shell>
  )
}

function OrgSettings({ role }: { role: OrgRole }) {
  const owner = role === "owner"
  return (
    <Shell path="/settings" crumbs={[{ label: ORG.name, href: "/dashboard" }, { label: "Settings" }]}>
      <FormColumn>
      <PageHeader title="Organization settings" description={`How ${ORG.name} is set up.`} />
      <SectionCard title="Organization" description="Shown to everyone you invite.">
        <Field name="org-name" label="Name" className="max-w-md">
          {(p) => <Input defaultValue={ORG.name} disabled={!owner} {...p} />}
        </Field>
        <Gap>there is no rename use case yet (tenancy has create, delete, restore, export, transfer). Add `renameOrganization` before this page is built.</Gap>
      </SectionCard>
      {owner ? (
        <Spec kind="plan" note="feature: export (Basic and Pro)" section="page-sections">
          <SectionCard
            title="Export data"
            description="Every member, invitation and audit entry, as a JSON file."
            action={<Act icon={<Download />} label="Export data" onClick={() => toast.success("Export ready", { description: "jairus.json downloaded." })} />}
          >
            <Spec kind="plugin" note="exportData: each plugin adds its own tables">
              <p className="text-muted-foreground">Only owners can export. The export is recorded in the audit log.</p>
            </Spec>
          </SectionCard>
        </Spec>
      ) : null}
      {owner ? (
        <SectionCard title="Transfer ownership" description="Make an admin the owner. You become an admin." defaultOpen={false}>
          <Field name="new-owner" label="New owner" description="Only admins can become the owner." className="max-w-md">
            {(p) => (
              <Select defaultValue="ben">
                <SelectTrigger id={p.id} aria-describedby={p["aria-describedby"]}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ben">Ben Okafor</SelectItem>
                </SelectContent>
              </Select>
            )}
          </Field>
          <div>
            <ConfirmDialog
              trigger={<Act icon={<ArrowRightLeft />} label="Transfer ownership" />}
              title="Make Ben Okafor the owner?"
              description="Ben gets billing, export and delete. You stay as an admin."
              confirmLabel="Transfer ownership"
              onConfirm={() => later(undefined)}
            />
          </div>
        </SectionCard>
      ) : null}
      <SectionCard title="Leave organization" description="You lose access until someone invites you again." defaultOpen={false}>
        {owner ? (
          <p className="text-muted-foreground">You are the only owner. Transfer ownership first, or delete the organization.</p>
        ) : (
          <div>
            <ConfirmDialog
              trigger={<Act icon={<LogOut />} label="Leave organization" />}
              title={`Leave ${ORG.name}?`}
              description="You lose access at once."
              confirmLabel="Leave"
              destructive
              onConfirm={() => later(undefined)}
            />
          </div>
        )}
      </SectionCard>
      {owner ? (
        <Spec kind="policy" note="organization.deleteGraceDays: 14" section="page-sections">
          <SectionCard
            title="Danger zone"
            description="Delete this organization."
            defaultOpen={false}
            className="border-destructive/40"
            action={
              <ConfirmDialog
                trigger={<Act icon={<Trash2 />} label="Delete organization" variant="destructive" />}
                title={`Delete ${ORG.name}?`}
                description="Members lose access at once. You can restore it within 14 days; then it is erased."
                confirmLabel="Delete organization"
                destructive
                onConfirm={async () => {
                  await later(undefined)
                  navigate("/organization-deleted")
                }}
              />
            }
          >
            <p className="text-muted-foreground">Deleting removes every member&apos;s access after a 14-day grace period.</p>
          </SectionCard>
        </Spec>
      ) : null}
      </FormColumn>
    </Shell>
  )
}

const INBOX: NotificationItem[] = [
  { id: "n1", text: "A new member joined the organization", href: "/settings/members", createdAt: new Date("2026-06-02T08:15:00Z"), read: false },
  { id: "n2", text: "There is a problem with the organization's payment", href: "/billing", createdAt: new Date("2026-06-01T17:40:00Z"), read: false },
  { id: "n3", text: "Your role is now Admin", href: "/settings/members", createdAt: new Date("2026-05-28T10:00:00Z"), read: true },
  { id: "n4", text: "The organization is now on the Pro plan", href: "/billing", createdAt: new Date("2026-05-20T12:30:00Z"), read: true },
]

/** The inbox: the member's notifications, marked read one at a time or all at once. */
function Inbox() {
  const [items, setItems] = useState(INBOX)
  const unread = items.filter((n) => !n.read).length
  const mark = (ids: readonly string[] | "all") => setItems((all) => all.map((n) => (ids === "all" || ids.includes(n.id) ? { ...n, read: true } : n)))
  return (
    <Shell path="/notifications" crumbs={[{ label: "Notifications" }]} unread={unread}>
      <FormColumn>
        <PageHeader title="Notifications" description="What happened in the organization that you should know." />
        <NotificationList
          items={items}
          unread={unread}
          nextHref="/notifications"
          markReadAction={async (_state, form) => {
            mark([String(form.get("notificationId"))])
            return later({ notice: "Marked as read." })
          }}
          markAllReadAction={async () => {
            mark("all")
            return later({ notice: `${unread} notifications marked as read.` })
          }}
        />
      </FormColumn>
    </Shell>
  )
}

function Profile() {
  const [saving, setSaving] = useState(false)
  return (
    <Shell path="/profile" crumbs={[{ label: "Profile" }]}>
      <FormColumn>
      <PageHeader title="Profile" description="How you appear to your team, and how you sign in." />
      <SectionCard title="Your details">
        <form
          className="grid max-w-md gap-4"
          onSubmit={async (event) => {
            event.preventDefault()
            setSaving(true)
            await later(null)
            setSaving(false)
            toast.success("Name saved")
          }}
        >
          <Field name="name" label="Name">
            {(p) => <Input defaultValue={ME.name} autoComplete="name" {...p} />}
          </Field>
          <Field name="email" label="Email" description="Your sign-in email. It cannot be changed here.">
            {(p) => <Input defaultValue={ME.email} readOnly {...p} />}
          </Field>
          <div>
            <Act type="submit" icon={<Save />} label="Save name" variant="primary" loading={saving} />
          </div>
        </form>
      </SectionCard>
      <SectionCard title="Password">
        <ChangePasswordForm action={async () => later({ notice: "Password changed. Other devices were signed out." })} />
      </SectionCard>
      <SectionCard title="Appearance" description="Light, dark, or follow your device.">
        <div>
          <ThemeToggle />
        </div>
      </SectionCard>
      <SectionCard title="Delete account" description="Remove your account and your memberships." defaultOpen={false} className="border-destructive/40">
        <p className="text-muted-foreground">Organizations you own alone are deleted with your account; you leave the others.</p>
        <div>
          <ConfirmDialog
            trigger={<Act icon={<Trash2 />} label="Delete account" variant="destructive" />}
            title="Delete your account?"
            description="This signs you out everywhere and cannot be undone."
            confirmLabel="Delete account"
            destructive
            onConfirm={async () => {
              await later(undefined)
              navigate("/sign-in")
            }}
          />
        </div>
      </SectionCard>
      </FormColumn>
    </Shell>
  )
}

function DeletedOrg({ role }: { role: OrgRole }) {
  return (
    <Shell path="/settings" crumbs={[{ label: ORG.name }]}>
      <PageHeader title={ORG.name} description="Deleted organization" />
      <Card>
        <EmptyState
          icon={<Trash2 />}
          title="This organization was deleted"
          description={
            role === "owner"
              ? "Members have no access. You can restore it until 26 January; then it is erased."
              : "Members have no access. Only an owner can restore it, until 26 January."
          }
          action={role === "owner" ? <Button onClick={() => navigate("/dashboard")}>Restore organization</Button> : undefined}
        />
      </Card>
    </Shell>
  )
}

// ── Signed out ─────────────────────────────────────────────────────────────────────────
const brand = <BrandLockup name="Jairus" logo={SAMPLE_LOGO} />
const LEGAL = (
  <Spec kind="policy" note="brand.legal: terms, privacy" inline>
    By continuing you agree to the <a className="underline underline-offset-2 hover:text-foreground" href="#">Terms</a> and{" "}
    <a className="underline underline-offset-2 hover:text-foreground" href="#">Privacy policy</a>.
  </Spec>
)
const ASIDE = {
  headline: "Everything your members need, in one calm place.",
  points: ["Invite your team in seconds", "Plans and billing that just work", "Secure by default, on every device"],
  quote: { text: "We moved our whole membership over in an afternoon. Our members noticed only that it got faster.", author: "Dana Ruiz", role: "COO, Northwind" },
}
const social = { providers: ["google"] as const, action: async () => void toast("Redirecting to Google…") }
const linkTo = (path: string, label: string) => (
  <a
    className="font-medium text-primary hover:underline"
    href={path}
    onClick={(e) => {
      e.preventDefault()
      navigate(path)
    }}
  >
    {label}
  </a>
)

function SignedOut({ screen }: { screen: Screen }) {
  switch (screen.id) {
    case "sign-in":
      return (
        <AuthLayout className="min-h-full" brand={brand} title="Welcome back" description="Sign in to your Jairus workspace." aside={ASIDE} legal={LEGAL} footer={<>New to Jairus? {linkTo("/sign-up", "Create an account")}</>}>
          <Spec kind="policy" note="signIn.socialProviders: google" section="auth-pages">
            <SignInForm
              action={async (_, data) => {
                await later(null)
                if (String(data.get("password")).length < 4) return { error: "Invalid email or password", values: { email: String(data.get("email")) } }
                navigate("/dashboard")
                return {}
              }}
              forgotPasswordHref="/forgot-password"
              social={social}
            />
          </Spec>
        </AuthLayout>
      )
    case "sign-up":
      return (
        <AuthLayout className="min-h-full" brand={brand} title="Create your account" description="Free for your first seat." aside={ASIDE} legal={LEGAL} footer={<>Already have an account? {linkTo("/sign-in", "Sign in")}</>}>
          <SignUpForm
            action={async () => {
              await later(null)
              navigate("/verify-email")
              return {}
            }}
            social={social}
          />
        </AuthLayout>
      )
    case "verify-email":
      return (
        <AuthLayout className="min-h-full" brand={brand} title="Check your email" description="Confirm your email to finish signing up." footer={<>Wrong address? {linkTo("/sign-up", "Start again")}</>}>
          <Spec kind="policy" note="signUp.requireEmailVerification">
            <VerifyEmailForm
              email={ME.email}
              action={async (_, data) => {
                if (String(data.get("code") ?? "").length !== 6) return later({ fieldErrors: { code: "That code is wrong or has expired: ask for a new one" } })
                navigate("/organizations/new")
                return {}
              }}
              resendAction={async () => later({ notice: "A new code is on its way." })}
              signInHref="/sign-in"
            />
          </Spec>
        </AuthLayout>
      )
    case "forgot":
      return (
        <AuthLayout className="min-h-full" brand={brand} title="Reset your password" description="We'll email you a link to choose a new one.">
          <ForgotPasswordForm
            action={async (_, data) => later({ notice: `If ${String(data.get("email") || "that address")} has an account, a reset link is on its way. It expires in 1 hour.`, values: { email: String(data.get("email") ?? "") } })}
            signInHref="/sign-in"
          />
        </AuthLayout>
      )
    case "reset":
      return (
        <AuthLayout className="min-h-full" brand={brand} title="Choose a new password" description={`For ${ME.email}.`}>
          <ResetPasswordForm action={async () => later({ notice: "Your password was changed, and every other device was signed out." })} token="demo" signInHref="/sign-in" />
        </AuthLayout>
      )
    case "invite":
      return (
        <AuthLayout className="min-h-full" brand={brand} title={`Join ${ORG.name}`} description="Ben Okafor invited you as a member.">
          <Card>
            <CardContent className="flex items-center gap-3">
              <Avatar name={ORG.name} initials={initialsOf(ORG.name)} />
              <div className="grid leading-tight">
                <span className="font-medium">{ORG.name}</span>
                <span className="text-sm text-muted-foreground">4 members · Pro</span>
              </div>
            </CardContent>
          </Card>
          <Button size="lg" className="w-full" onClick={() => navigate("/dashboard")}>
            Accept invitation
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Signed in as {ME.email}. Not you? {linkTo("/sign-in", "Use another account")}
          </p>
        </AuthLayout>
      )
    case "new-org":
      return (
        <AuthLayout className="min-h-full" brand={brand} title="Create an organization" description="A shared space for your team, with its own members and plan.">
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              navigate("/dashboard")
            }}
          >
            <Field name="name" label="Organization name" description="You can invite your team next.">
              {(p) => <Input placeholder="Jairus" required {...p} />}
            </Field>
            <Button type="submit" size="lg" className="w-full">
              Create organization
            </Button>
            <Button type="button" variant="link" onClick={() => navigate("/dashboard")}>
              Not now: use my personal workspace
            </Button>
          </form>
        </AuthLayout>
      )
    default:
      return (
        <main className="grid min-h-full place-items-center p-6">
          <div className="grid max-w-md justify-items-center gap-3 text-center">
            <p className="font-mono text-sm text-muted-foreground">404</p>
            <h1 className="font-heading text-3xl font-semibold">Page not found</h1>
            <p className="text-muted-foreground">The link may be old, or the page was moved.</p>
            <Button className="mt-2" onClick={() => navigate("/dashboard")}>
              Back to the dashboard
            </Button>
          </div>
        </main>
      )
  }
}

function Portal({ role, screen }: MockContext) {
  const r = role as OrgRole
  if (!screen.shell) return <SignedOut screen={screen} />
  switch (screen.id) {
    case "dashboard":
      return <Dashboard role={r} />
    case "members":
      return <Members role={r} />
    case "billing":
      return <Billing role={r} />
    case "settings":
      return <OrgSettings role={r} />
    case "profile":
      return <Profile />
    case "notifications":
      return <Inbox />
    default:
      return <DeletedOrg role={r} />
  }
}

export const PORTAL: MockApp = {
  screens: SCREENS,
  defaultScreen: "members",
  roles: [
    { id: "owner", label: "Signed in: owner" },
    { id: "admin", label: "Signed in: admin" },
    { id: "member", label: "Signed in: member" },
  ],
  appMode: true,
  render: (context) => <Portal {...context} />,
}
