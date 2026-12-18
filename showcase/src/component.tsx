// The Components view of index.html: the @hey-jairus/ui design system, real components, interactive, in
// every palette, light and dark (foundations, components, the sign-in pages, accessibility).
import {
  Bold,
  ChevronsUpDown,
  Copy,
  FileClock,
  Italic,
  LayoutGrid,
  LayoutList,
  ListFilter,
  MoreHorizontal,
  Underline,
  Mail,
  Pencil,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserRound,
} from "lucide-react"
import { useEffect, useState, type ReactNode } from "react"
import {
  AccessDenied,
  ActionMenu,
  Alert,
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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  ConfirmDialog,
  DisclosureContent,
  DisclosureItem,
  DisclosureList,
  DisclosureTrigger,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  EmptyState,
  ForgotPasswordForm,
  Field,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  IconButton,
  Input,
  Label,
  PageHeader,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  Progress,
  RadioGroup,
  RadioGroupItem,
  ScrollArea,
  SectionCard,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Pagination,
  BrandLockup,
  ResetPasswordForm,
  SignInForm,
  SignUpForm,
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Skeleton,
  Slider,
  StatCard,
  StatGroup,
  Switch,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  Toggle,
  ToggleGroup,
  ToggleGroupItem,
  WorkspaceCardHeader,
  toast,
  cn,
  initialsOf,
} from "@hey-jairus/ui"
import { COLOR_TOKENS, contrastReport, CONTROL, DEFAULT_PALETTE, TYPE_SCALE } from "@hey-jairus/ui/theme"
import { Frame, SAMPLE_LOGO } from "./kit"
import { COMPONENT_TABS, firstSectionOf, sectionOf, type SectionId } from "./sections"
import { SpecNotes, type SpecKind } from "./spec"

/** Every contrast check, per palette: computed once, by the same generator the CSS comes from. */
const REPORT = contrastReport()

/** Static class names (Tailwind only generates classes it can see written out). */
const TYPE_CLASS = { xs: "text-xs", sm: "text-sm", base: "text-base", lg: "text-lg", xl: "text-xl", "2xl": "text-2xl", "3xl": "text-3xl", "4xl": "text-4xl", "5xl": "text-5xl" }
const demoSignIn = async () => ({ error: "Invalid email or password", values: { email: "ana@jairus.test" } })
const demoChange = async () => ({ notice: "Password changed. Other devices were signed out." })

/** Spec notes per section: the states it shows, what keeps it accessible, and what is missing. Shown
 *  under the section's title while the toolbar's Spec notes are on. */
const NOTES: Partial<Record<SectionId, readonly { kind: SpecKind; text: string }[]>> = {
  "colour-tokens": [{ kind: "a11y", text: "Every palette's tokens come from one tonal ladder and are checked in light and dark (the Accessibility tab)." }],
  "control-heights": [{ kind: "a11y", text: "In the mobile app mode every control is at least 44px on touch screens; a mouse keeps these heights." }],
  buttons: [
    { kind: "state", text: "Busy (loading) keeps its colour and shows a spinner; disabled fades. They must never look alike." },
    { kind: "a11y", text: "An icon button's label is its accessible name and its hover hint; primary and submit actions show it from sm up." },
  ],
  forms: [
    { kind: "a11y", text: "Each field's error is linked to the field and announced; the border meets 3:1." },
    { kind: "state", text: "Fields use 16px text on touch screens, so iOS never zooms on focus." },
  ],
  status: [{ kind: "a11y", text: "The words carry the meaning, never the colour alone; plans and roles use outline badges." }],
  overlays: [
    { kind: "a11y", text: "Dialogs and menus keep focus inside, close on Escape and return focus to their trigger." },
    { kind: "state", text: "On app-mode phones a dialog is a bottom sheet you can swipe away." },
  ],
  "page-sections": [{ kind: "state", text: "Cards on desktop; on an app-mode phone each section collapses from its header." }],
  sheets: [{ kind: "state", text: "Action menus become action sheets on app-mode phones." }],
  states: [{ kind: "state", text: "Every list has an empty state; every guarded page has an access-denied state." }],
  disclosure: [{ kind: "a11y", text: "Tone carries meaning together with words: warning needs attention, destructive failed." }],
  "auth-pages": [
    { kind: "state", text: "The brand panel shows from 1024px; Google sits above the email form; forgot password confirms with a timed resend." },
    { kind: "gap", text: "No verification-code form: sign-up needs VerifyEmailForm (code input, resend timer)." },
  ],
  contrast: [{ kind: "a11y", text: "WCAG 2.2 AA: text 4.5:1, component boundaries and focus 3:1, for every palette in light and dark." }],
}

const Section = ({ id, title, description, children }: { id: SectionId; title?: string; description?: string; children: ReactNode }) => (
  <section id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-32 grid-cols-1 gap-4">
    <div className="grid gap-1">
      <h2 id={`${id}-title`} className="font-heading text-2xl font-semibold">
        {title ?? sectionOf(id)!.label}
      </h2>
      {description ? <p className="max-w-prose text-muted-foreground">{description}</p> : null}
    </div>
    <SpecNotes notes={NOTES[id]} />
    {children}
  </section>
)

// ── Foundations ──────────────────────────────────────────────────────────────────────
function Swatch({ token }: { token: string }) {
  const [value, setValue] = useState("")
  useEffect(() => {
    const read = () => setValue(getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim())
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, { attributes: true })
    return () => observer.disconnect()
  }, [token])
  return (
    <div className="grid gap-1.5">
      <div className="h-12 rounded-md border" style={{ background: `var(--${token})` }} />
      <p className="font-mono text-xs [overflow-wrap:anywhere] text-foreground">{token}</p>
      <p className="truncate font-mono text-xs text-muted-foreground">{value}</p>
    </div>
  )
}

function Foundations() {
  return (
    <div className="grid gap-12">
      <Section id="colour-tokens" title="Colour tokens" description="Every palette defines all of these, in light and dark, from one tonal ladder.">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {COLOR_TOKENS.filter((t) => t !== "shadow-color").map((t) => (
            <Swatch key={t} token={t} />
          ))}
        </div>
      </Section>
      <Section id="type-scale" title="Type scale" description="14px body for product UI; heading typeface for titles. Line height and tracking are part of each step.">
        <Card className="gap-0 py-2">
          {Object.entries(TYPE_SCALE)
            .reverse()
            .map(([step, t]) => (
              <div key={step} className="flex items-baseline gap-6 border-b px-6 py-3 last:border-0">
                <span className="grid w-24 shrink-0 font-mono text-xs text-muted-foreground">
                  <span>text-{step}</span>
                  <span>
                    {Math.round(t.size * 16)}/{Math.round(t.line * 16)}
                  </span>
                </span>
                <span className={cn(TYPE_CLASS[step as keyof typeof TYPE_CLASS], ["2xl", "3xl", "4xl", "5xl", "xl"].includes(step) && "font-heading font-semibold", "truncate")}>
                  {["2xl", "3xl", "4xl", "5xl"].includes(step) ? "Organizations grow here" : "Invite your team and manage billing in one place."}
                </span>
              </div>
            ))}
        </Card>
        <p className="font-mono text-sm text-muted-foreground">Mono: 4242 4242 4242 4242 · INV-2030-0042 · 7f3c2a9e</p>
      </Section>
      <Section id="control-heights" title="Control heights" description="Every button, field, select and icon button uses one of these heights (scaled by density).">
        <div className="flex flex-wrap items-end gap-4">
          {(Object.keys(CONTROL) as (keyof typeof CONTROL)[]).map((size) => (
            <div key={size} className="grid justify-items-center gap-2">
              <Button size={size}>Button {size}</Button>
              <span className="font-mono text-xs text-muted-foreground">
                {size} · {CONTROL[size] * 4}px
              </span>
            </div>
          ))}
        </div>
      </Section>
      <Section id="radius-elevation" title="Radius and elevation">
        <div className="flex flex-wrap gap-6">
          {["rounded-sm", "rounded-md", "rounded-lg", "rounded-xl"].map((r, i) => (
            <div key={r} className={`grid size-28 place-items-center border bg-card ${r} ${["shadow-xs", "shadow-sm", "shadow-md", "shadow-lg"][i]}`}>
              <span className="text-center font-mono text-xs text-muted-foreground">
                {r}
                <br />
                {["shadow-xs", "shadow-sm", "shadow-md", "shadow-lg"][i]}
              </span>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ── Components ───────────────────────────────────────────────────────────────────────
function Components() {
  const [listed, setListed] = useState(true)
  return (
    <div className="grid gap-12">
      <Section id="buttons" title="Buttons" description="Primary for the one main action per view; outline and ghost for the rest; destructive only for irreversible actions.">
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Delete</Button>
            <Button variant="link">Link</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button>
              <Plus /> New organization
            </Button>
            <Button loading>Saving</Button>
            <Button disabled>Disabled</Button>
            <Button variant="outline" size="sm">
              <Mail /> Resend
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <IconButton icon={<Pencil />} label="Edit" />
            <IconButton icon={<UserPlus />} label="Invite member" variant="primary" />
            <IconButton icon={<UserPlus />} label="Sending invitation" variant="primary" showLabel loading />
            <IconButton icon={<Settings />} label="Settings" variant="outline" />
            <IconButton icon={<Trash2 />} label="Delete" variant="destructive" />
            <span className="text-sm text-muted-foreground">Icon buttons: the member-space standard; primary and submit actions show their label from sm up, the rest give it on hover.</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["icon-xs", "icon-sm", "icon", "icon-lg"] as const).map((size) => (
              <Button key={size} size={size} variant="outline" aria-label={`Edit (${size})`}>
                <Pencil />
              </Button>
            ))}
            <span className="text-sm text-muted-foreground">The icon sizes (IconButton&apos;s xs, sm, md and lg).</span>
          </div>
        </div>
      </Section>

      <Section id="forms" title="Forms" description="Fields share the control scale; the border meets 3:1; errors are linked to their field.">
        <Card>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <Field name="org" label="Organization name" description="Shown to everyone you invite.">
              {(p) => <Input defaultValue="Jairus" {...p} />}
            </Field>
            <Field name="email" label="Billing email" error="Enter a valid email address">
              {(p) => <Input type="email" defaultValue="billing@jairus" {...p} />}
            </Field>
            <div className="grid gap-1.5">
              <Label>Role</Label>
              <Select defaultValue="member">
                <SelectTrigger aria-label="Role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="member">Member</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Field name="search" label="Small field">
              {(p) => <Input size="sm" placeholder="Search members" {...p} />}
            </Field>
            <Field name="notes" label="Notes" className="sm:col-span-2">
              {(p) => <Textarea placeholder="Anything the team should know" {...p} />}
            </Field>
            <div className="flex items-center gap-2">
              <Checkbox id="c1" defaultChecked />
              <Label htmlFor="c1" className="font-normal">
                Email me a weekly summary
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="s1" defaultChecked />
              <Label htmlFor="s1" className="font-normal">
                Two-step verification
              </Label>
            </div>
          </CardContent>
        </Card>
      </Section>

      <ChoiceAndRange />
      <PopoversAndRegions />

      <Section
        id="status"
        title="Status"
        description="Status badges carry a fixed hue in every palette, and the words carry the meaning. Plans and roles are not status: outline badges, so a primary-coloured palette never makes Pro look like Active."
      >
        <div className="flex flex-wrap gap-2">
          <Badge variant="success">Active</Badge>
          <Badge variant="warning">Past due</Badge>
          <Badge variant="info">Trial</Badge>
          <Badge variant="destructive">Canceled</Badge>
          <Badge>Draft</Badge>
          <Badge variant="outline">Pro</Badge>
          <Badge variant="outline">Owner</Badge>
        </div>
        <div className="grid items-start gap-3 lg:grid-cols-2">
          <Alert variant="info" title="Your trial ends in 6 days">
            Choose a plan to keep your workspace.
          </Alert>
          <Alert variant="success" title="Invitation sent">
            Ben will get an email with a link that expires in 7 days.
          </Alert>
          <Alert variant="warning" title="Payment failed">
            Update your card to avoid interruption.
          </Alert>
          <Alert variant="destructive" title="Couldn't delete the organization" action={<Button size="sm" variant="outline">Try again</Button>}>
            The billing provider didn&apos;t respond.
          </Alert>
        </div>
      </Section>

      <Section id="overlays" title="Overlays" description="Menus, dialogs, tooltips and toasts share one surface.">
        <div className="flex flex-wrap items-center gap-3">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Open dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Rename organization</DialogTitle>
                <DialogDescription>Members see the new name immediately.</DialogDescription>
              </DialogHeader>
              <Field name="name" label="Name">
                {(p) => <Input defaultValue="Jairus" {...p} />}
              </Field>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button>Save</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <ConfirmDialog
            trigger={<IconButton icon={<Trash2 />} label="Delete organization" variant="outline" />}
            title="Delete Jairus?"
            description="Members lose access at once. You can restore it within 14 days."
            confirmLabel="Delete organization"
            destructive
            onConfirm={() => new Promise((r) => setTimeout(r, 900))}
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">Menu</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Member</DropdownMenuLabel>
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Pencil /> Change role <DropdownMenuShortcut>⌘R</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Mail /> Resend invitation
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem checked={listed} onCheckedChange={(v) => setListed(v === true)}>
                Listed in the directory
              </DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <Trash2 /> Remove from organization
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" onClick={() => toast.success("Changes saved", { description: "Your organization settings are up to date." })}>
            Show toast
          </Button>
        </div>
      </Section>

      <Section id="cards" title="Cards, tabs, avatars, loading">
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Plan</CardTitle>
              <CardDescription>Billed monthly · renews 1 Feb</CardDescription>
              <CardAction>
                <Badge variant="outline">Pro</Badge>
              </CardAction>
            </CardHeader>
            <CardContent className="grid gap-1">
              <p className="font-heading text-3xl font-semibold tabular-nums">$49</p>
              <p className="text-muted-foreground">per month, 10 seats included</p>
            </CardContent>
            <CardFooter className="border-t">
              <Button variant="outline">Manage billing</Button>
            </CardFooter>
          </Card>
          <Card>
            <CardContent>
              <Tabs defaultValue="members">
                <TabsList>
                  <TabsTrigger value="members">Members</TabsTrigger>
                  <TabsTrigger value="invites">Invitations</TabsTrigger>
                  <TabsTrigger value="audit">Audit</TabsTrigger>
                </TabsList>
                <TabsContent value="members" className="flex items-center gap-3">
                  {["Ana Silva", "Ben Okafor", "Chen Wei"].map((n) => (
                    <Avatar key={n} name={n} initials={initialsOf(n)} />
                  ))}
                </TabsContent>
                <TabsContent value="invites" className="text-muted-foreground">
                  2 pending invitations.
                </TabsContent>
                <TabsContent value="audit" className="grid gap-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-2/3" />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
          <Card className="gap-0 py-0 lg:col-span-2">
            <WorkspaceCardHeader
              title="Invitations"
              description="Sent from this organization, newest first."
              actions={<IconButton icon={<UserPlus />} label="Invite member" variant="primary" />}
            />
            <CardContent className="grid gap-3 py-4">
              {["ben@jairus.test", "chen@jairus.test"].map((email, i) => (
                <div key={email} className="grid gap-3">
                  {i > 0 ? <Separator /> : null}
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate">{email}</span>
                    <Badge variant="neutral">Pending</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
            <Pagination page={2} pageCount={7} href={(page) => `/invitations?page=${page}`} summary="12 invitations" />
          </Card>
        </div>
      </Section>

      <Section
        id="page-sections"
        title="Page sections"
        description="A long page as cards on desktop; on a phone in Mobile app mode each section collapses from its header, like native settings."
      >
        <div className="grid gap-4">
          <SectionCard title="Profile" description="How other members see you.">
            <Field name="display-name" label="Display name">
              {(p) => <Input {...p} defaultValue="Ana Silva" />}
            </Field>
          </SectionCard>
          <SectionCard
            title="Danger zone"
            description="Leave or delete this organization."
            defaultOpen={false}
            className="border-destructive/40"
            action={
              <ConfirmDialog
                trigger={<IconButton icon={<Trash2 />} label="Delete organization" variant="destructive" />}
                title="Delete Jairus?"
                description="Members lose access at once. You can restore it within 14 days."
                confirmLabel="Delete organization"
                destructive
                onConfirm={() => new Promise((r) => setTimeout(r, 900))}
              />
            }
          >
            <p className="text-muted-foreground">Deleting removes every member's access after a 14-day grace period.</p>
          </SectionCard>
        </div>
      </Section>
      <Section
        id="sheets"
        title="Sheets and action menus"
        description="Switch to Mobile app mode and narrow the window (or use a phone): dialogs become bottom sheets you can swipe away, and action menus become action sheets."
      >
        <div className="flex flex-wrap items-center gap-3">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline">Open a bottom sheet</Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Filter members</SheetTitle>
                <SheetDescription>Swipe the handle down to close, or press Escape.</SheetDescription>
              </SheetHeader>
              <SheetBody className="grid gap-3">
                {["Owners", "Admins", "Members", "Invited"].map((role) => (
                  <label key={role} className="flex items-center gap-3 text-base">
                    <Checkbox defaultChecked={role !== "Invited"} />
                    {role}
                  </label>
                ))}
              </SheetBody>
              <SheetFooter>
                <SheetClose asChild>
                  <Button>Show results</Button>
                </SheetClose>
              </SheetFooter>
            </SheetContent>
          </Sheet>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Open a dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Rename organization</DialogTitle>
                <DialogDescription>On a phone in app mode this is a bottom sheet.</DialogDescription>
              </DialogHeader>
              <Input defaultValue="Jairus" aria-label="Organization name" />
              <DialogFooter>
                <Button>Save</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <ActionMenu
            trigger={<IconButton icon={<MoreHorizontal />} label="Actions for Ana Silva" variant="outline" />}
            label="Ana Silva"
            items={[
              { label: "Change role", icon: <ShieldCheck />, onSelect: () => toast("Change role") },
              { label: "Open profile", icon: <UserRound />, href: "#" },
              { label: "Remove member", icon: <Trash2 />, destructive: true, onSelect: () => toast("Removed") },
            ]}
          />
        </div>
      </Section>
      <Section id="states" title="States" description="What a page shows when a list is empty, and when a permission check fails.">
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card>
            <EmptyState icon={<FileClock />} title="No matching events" description="Try another action name or clear the search." />
          </Card>
          <Card>
            <AccessDenied action={<Button variant="outline">Back to overview</Button>} />
          </Card>
        </div>
      </Section>
      <Section
        id="disclosure"
        title="Disclosure (expandable rows)"
        description="Scan first, open on demand: operations, skills, settings groups, FAQs. Tone carries meaning (warning = needs attention, destructive = failed); on phones the description wraps under the title."
      >
        <DisclosureList type="single" collapsible defaultValue="invite">
          {[
            {
              value: "invite",
              tag: "POST",
              tone: "primary" as const,
              title: "Invite a member",
              description: "Sends an invitation email; the invitee joins with the role you choose (never as owner).",
              meta: <Badge variant="outline">owner, admin</Badge>,
              command: "POST /orgs/{orgId}/invitations",
              detail: "The link expires after 7 days. Inviting the same address again replaces the earlier link.",
              fields: [
                ["orgId", "The organization, from the URL; checked against your memberships"],
                ["email", "Who to invite; an existing member is refused"],
                ["role", "member or admin (ownership is transferred, never invited)"],
              ],
            },
            {
              value: "members",
              tag: "GET",
              tone: "default" as const,
              title: "List members",
              description: "Every member of the organization with their role and status, newest first, 25 per page.",
              meta: <Badge variant="outline">any member</Badge>,
              command: "GET /orgs/{orgId}/members?page=1",
              detail: "People who have not accepted yet appear with the status Invited.",
              fields: [
                ["page", "Page number, from 1"],
                ["q", "Optional: matches name or email"],
              ],
            },
            {
              value: "transfer",
              tag: "PATCH",
              tone: "warning" as const,
              title: "Transfer ownership",
              description: "Promotes the new owner before demoting you, so the organization is never left without one.",
              meta: <Badge variant="warning">confirms first</Badge>,
              command: "PATCH /orgs/{orgId}/owner",
              detail: "You confirm by typing the organization's name, and stay an admin afterwards.",
              fields: [["newOwnerId", "An existing admin of the organization"]],
            },
            {
              value: "webhook",
              tag: "Failed",
              tone: "destructive" as const,
              title: "Billing webhook",
              description: "Last delivery was rejected: the signature did not match. Stripe retries for three days.",
              meta: <Badge variant="destructive">3 failures</Badge>,
              command: "POST /api/webhooks/stripe",
              detail: "Check that the deployment's webhook secret matches the endpoint in Stripe, then resend the event from Stripe.",
              fields: [["stripe-signature", "The header Stripe signs each delivery with, checked against the endpoint secret"]],
            },
          ].map((op) => (
            <DisclosureItem key={op.value} value={op.value} tone={op.tone}>
              <DisclosureTrigger tag={op.tag} title={op.title} description={op.description} meta={op.meta} />
              <DisclosureContent>
                <p className="max-w-prose text-muted-foreground">{op.detail}</p>
                <div className="flex items-center gap-2 rounded-md border bg-muted px-3 py-2 font-mono text-sm">
                  <span className="min-w-0 flex-1 truncate">{op.command}</span>
                  <IconButton icon={<Copy />} label="Copy" size="xs" onClick={() => toast("Copied")} />
                </div>
                <Table>
                  <TableCaption>The fields this delivery was checked against.</TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Field</TableHead>
                      <TableHead>What it means</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {op.fields.map(([name, meaning]) => (
                      <TableRow key={name}>
                        <TableCell className="font-mono text-sm">{name}</TableCell>
                        <TableCell>{meaning}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </DisclosureContent>
            </DisclosureItem>
          ))}
        </DisclosureList>
      </Section>
    </div>
  )
}

// ── Choice, range and progress; popovers, previews and regions ──────────────────────────
const ROLE_CHOICES = [
  { value: "member", label: "Member", hint: "Uses the workspace; sees the team." },
  { value: "admin", label: "Admin", hint: "Also invites and manages members." },
]

function ChoiceAndRange() {
  const [seats, setSeats] = useState([4])
  const [price, setPrice] = useState([20, 80])
  const [view, setView] = useState("list")
  return (
    <Section
      id="choice"
      title="Choice, range and progress"
      description="A radio group for 2–5 visible options (a Select for more); a toggle group for a view or a format; a slider where the position matters more than the exact number; progress for work with a known end."
    >
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Radio group</CardTitle>
            <CardDescription>Each option shows what it means, so nobody has to open a menu to compare.</CardDescription>
          </CardHeader>
          <CardContent>
            <RadioGroup aria-label="Role" defaultValue="member" className="gap-2">
              {ROLE_CHOICES.map((r) => (
                <Label
                  key={r.value}
                  htmlFor={`rg-${r.value}`}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent/40"
                >
                  <RadioGroupItem id={`rg-${r.value}`} value={r.value} className="mt-0.5" />
                  <span className="grid gap-0.5">
                    <span className="font-medium">{r.label}</span>
                    <span className="text-sm text-muted-foreground">{r.hint}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Toggle and toggle group</CardTitle>
            <CardDescription>Pressed stays pressed. Single picks one view; multiple sets independent options.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <ToggleGroup type="single" variant="outline" aria-label="View" value={view} onValueChange={(v) => v && setView(v)}>
                <ToggleGroupItem value="list" aria-label="List view">
                  <LayoutList />
                </ToggleGroupItem>
                <ToggleGroupItem value="grid" aria-label="Grid view">
                  <LayoutGrid />
                </ToggleGroupItem>
              </ToggleGroup>
              <span className="text-sm text-muted-foreground">Showing a {view}</span>
            </div>
            <ToggleGroup type="multiple" aria-label="Formatting" defaultValue={["bold"]}>
              <ToggleGroupItem value="bold" aria-label="Bold">
                <Bold />
              </ToggleGroupItem>
              <ToggleGroupItem value="italic" aria-label="Italic">
                <Italic />
              </ToggleGroupItem>
              <ToggleGroupItem value="underline" aria-label="Underline">
                <Underline />
              </ToggleGroupItem>
            </ToggleGroup>
            <div className="flex flex-wrap items-center gap-2">
              <Toggle size="sm" variant="outline" aria-label="Only failures">
                Only failures
              </Toggle>
              <Toggle variant="outline">Unread</Toggle>
              <Toggle size="lg" variant="outline" disabled>
                Archived
              </Toggle>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Slider</CardTitle>
            <CardDescription>One value, or a range with a name on each thumb. The number sits beside it.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <div className="grid gap-3">
              <div className="flex items-center justify-between">
                <Label id="seats-label">Seats</Label>
                <span className="tabular-nums text-muted-foreground">{seats[0]} of 10</span>
              </div>
              <Slider aria-labelledby="seats-label" value={seats} onValueChange={setSeats} min={1} max={10} />
            </div>
            <div className="grid gap-3">
              <div className="flex items-center justify-between">
                <Label>Price range</Label>
                <span className="tabular-nums text-muted-foreground">
                  ${price[0]} – ${price[1]}
                </span>
              </div>
              <Slider value={price} onValueChange={setPrice} thumbLabels={["Minimum price", "Maximum price"]} step={5} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Progress</CardTitle>
            <CardDescription>A determinate bar when the end is known; an indeterminate one when it is not.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            {[
              { label: "Seats used", value: 4, max: 10, note: "4 of 10" },
              { label: "Setup", value: 3, max: 4, note: "3 of 4 steps" },
              { label: "Storage", value: 92, max: 100, note: "92%" },
            ].map((p) => (
              <div key={p.label} className="grid gap-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{p.label}</span>
                  <span className="tabular-nums text-muted-foreground">{p.note}</span>
                </div>
                <Progress aria-label={p.label} value={p.value} max={p.max} />
              </div>
            ))}
            <div className="grid gap-2">
              <span className="text-sm font-medium">Importing members…</span>
              <Progress aria-label="Importing members" />
            </div>
          </CardContent>
        </Card>
      </div>
    </Section>
  )
}

const FEED = [
  "Plan override granted: Pro, 30 days",
  "Subscriber viewed: Jairus",
  "Staff role granted: support",
  "User suspended: spam@example.test",
  "Organization deleted: Umbrella Corp",
  "Signed in: Sam Patel",
  "Invitation accepted: chen@jairus.test",
  "Member removed: old@jairus.test",
]

function PopoversAndRegions() {
  return (
    <Section
      id="popovers"
      title="Popovers, previews and regions"
      description="A popover holds a short task beside its trigger (filters, a quick form); a hover card previews what a link leads to and is never the only way there; a scroll area keeps a long list inside its card; a collapsible hides what most people never need."
    >
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Popover</CardTitle>
            <CardDescription>Focus moves in, Escape returns it to the trigger.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">
                  <ListFilter /> Filters
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" aria-label="Filters" className="grid gap-4">
                <div className="grid gap-1">
                  <p className="font-medium">Filter members</p>
                  <p className="text-sm text-muted-foreground">Show only some roles.</p>
                </div>
                {["Owner", "Admin", "Member"].map((r) => (
                  <div key={r} className="flex items-center gap-2">
                    <Checkbox id={`pf-${r}`} defaultChecked />
                    <Label htmlFor={`pf-${r}`} className="font-normal">
                      {r}
                    </Label>
                  </div>
                ))}
                <div className="flex justify-end gap-2">
                  <PopoverClose asChild>
                    <Button size="sm" variant="ghost">
                      Reset
                    </Button>
                  </PopoverClose>
                  <PopoverClose asChild>
                    <Button size="sm">Apply</Button>
                  </PopoverClose>
                </div>
              </PopoverContent>
            </Popover>
            <span className="text-sm text-muted-foreground">
              Hover or focus{" "}
              <HoverCard openDelay={200}>
                <HoverCardTrigger href="#" className="font-medium text-foreground underline underline-offset-4" onClick={(e) => e.preventDefault()}>
                  Ana Silva
                </HoverCardTrigger>
                <HoverCardContent className="grid gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name="Ana Silva" initials={initialsOf("Ana Silva")} />
                    <div className="grid leading-tight">
                      <span className="font-medium">Ana Silva</span>
                      <span className="text-sm text-muted-foreground">ana@jairus.test</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">Owner</Badge>
                    <Badge variant="success">Active</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">Joined March 2030</p>
                </HoverCardContent>
              </HoverCard>{" "}
              for a preview.
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Scroll area</CardTitle>
            <CardDescription>Themed scrollbars; the region is named and focusable, so the keyboard can scroll it.</CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-44 rounded-md border" tabIndex={0} role="region" aria-label="Recent activity">
              <ul className="grid divide-y">
                {FEED.map((item) => (
                  <li key={item} className="px-3 py-2 text-sm">
                    {item}
                  </li>
                ))}
              </ul>
            </ScrollArea>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Collapsible</CardTitle>
            <CardDescription>One region behind its own trigger. For a list of expandable rows, use Disclosure.</CardDescription>
          </CardHeader>
          <CardContent>
            <Collapsible className="grid gap-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">Webhook delivery</span>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm">
                    <ChevronsUpDown /> Advanced options
                  </Button>
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent className="grid gap-4 sm:grid-cols-2">
                <Field name="retries" label="Retries" description="Attempts before an event is marked failed.">
                  {(p) => <Input type="number" defaultValue={3} {...p} />}
                </Field>
                <Field name="timeout" label="Timeout (seconds)">
                  {(p) => <Input type="number" defaultValue={10} {...p} />}
                </Field>
              </CollapsibleContent>
            </Collapsible>
          </CardContent>
        </Card>
      </div>
    </Section>
  )
}

// ── Sign-in: the auth pages ──────────────────────────────────────────────────────────────
const demoForgot = async (_: unknown, data: FormData) => ({
  notice: `If ${String(data.get("email") || "that address")} has an account, a reset link is on its way. It expires in 1 hour.`,
  values: { email: String(data.get("email") ?? "") },
})
const demoReset = async () => ({ notice: "Your password was changed, and every other device was signed out." })
const demoSocial = async (data: FormData) => {
  toast(`Redirecting to ${data.get("provider") === "google" ? "Google" : "GitHub"}…`)
}
const AUTH_ASIDE = {
  headline: "Everything your members need, in one calm place.",
  points: ["Invite your team in seconds", "Plans and billing that just work", "Secure by default, on every device"],
  quote: { text: "We moved our whole membership over in an afternoon. Our members noticed only that it got faster.", author: "Dana Ruiz", role: "COO, Northwind" },
}
const LEGAL = (
  <>
    By continuing you agree to the <a className="underline underline-offset-2 hover:text-foreground" href="#">Terms</a> and{" "}
    <a className="underline underline-offset-2 hover:text-foreground" href="#">Privacy policy</a>.
  </>
)

function AuthPattern() {
  const brand = <BrandLockup name="Jairus" logo={SAMPLE_LOGO} />
  return (
    <Section id="auth-pages" description="The auth layout and every auth form: sign in, sign up, forgot and reset password, change password.">
      <div className="grid gap-8">
      <Frame scroll>
        <AuthLayout
          className="min-h-full"
          brand={brand}
          title="Welcome back"
          description="Sign in to your Jairus workspace."
          aside={AUTH_ASIDE}
          legal={LEGAL}
          footer={
            <>
              New to Jairus?{" "}
              <a className="font-medium text-primary hover:underline" href="#">
                Create an account
              </a>
            </>
          }
        >
          <SignInForm action={demoSignIn} forgotPasswordHref="#" social={{ providers: ["google"], action: demoSocial }} />
        </AuthLayout>
      </Frame>
      <div className="grid items-start gap-8 lg:grid-cols-3">
        <Frame className="h-auto">
          <AuthLayout className="min-h-0" brand={brand} title="Create your account" description="Free for your first three seats." legal={LEGAL}>
            <SignUpForm action={async () => ({})} social={{ providers: ["google"], action: demoSocial }} />
          </AuthLayout>
        </Frame>
        <Frame className="h-auto">
          <AuthLayout className="min-h-0" brand={brand} title="Reset your password" description="We'll email you a link to choose a new one.">
            <ForgotPasswordForm action={demoForgot} signInHref="#" />
          </AuthLayout>
        </Frame>
        <Frame className="h-auto">
          <AuthLayout className="min-h-0" brand={brand} title="Choose a new password" description="For ana@jairus.test.">
            <ResetPasswordForm action={demoReset} token="demo" signInHref="#" />
          </AuthLayout>
        </Frame>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Change password</CardTitle>
          <CardDescription>Inside the account page (a member space).</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm action={demoChange} />
        </CardContent>
      </Card>
      </div>
    </Section>
  )
}

// ── Accessibility report ────────────────────────────────────────────────────────────────
function Report() {
  const [palette, setPalette] = useState(document.documentElement.dataset.palette ?? DEFAULT_PALETTE)
  useEffect(() => {
    const observer = new MutationObserver(() => setPalette(document.documentElement.dataset.palette ?? DEFAULT_PALETTE))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette"] })
    return () => observer.disconnect()
  }, [])
  const report = REPORT[palette]!
  return (
    <Section
      id="contrast"
      title={`${report.label}: contrast`}
      description={`${report.story} ${report.preset ? `Character from tweakcn "${report.preset}".` : "An original palette."} ${report.adjustments} safety-net adjustments: every tone comes from the ladder. Text needs 4.5:1, component boundaries and focus 3:1 (WCAG 2.2 AA).`}
    >
      <StatGroup>
        <StatCard label="Checks" value={report.checks.length} hint="light and dark" />
        <StatCard label="Failures" value={report.checks.filter((r) => r.ratio < r.min).length} />
        <StatCard label="Safety-net adjustments" value={report.adjustments} />
      </StatGroup>
      <DisclosureList type="single" collapsible>
        <DisclosureItem value="rows">
          <DisclosureTrigger tag="AA" title="Every contrast pair" description="Each text and part against each surface it sits on, with its ratio." />
          <DisclosureContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mode</TableHead>
                  <TableHead>Text or part</TableHead>
                  <TableHead>On</TableHead>
                  <TableHead className="text-right">Ratio</TableHead>
                  <TableHead className="text-right">Needs</TableHead>
                  <TableHead>Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.checks.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell>{r.mode}</TableCell>
                    <TableCell className="font-mono text-sm">{r.fg}</TableCell>
                    <TableCell className="font-mono text-sm">{r.bg}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.ratio.toFixed(2)}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.min}</TableCell>
                    <TableCell>
                      <Badge variant={r.ratio >= r.min ? "success" : "destructive"}>{r.ratio >= r.min ? "Pass" : "Fail"}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DisclosureContent>
        </DisclosureItem>
      </DisclosureList>
    </Section>
  )
}

/** The Components view: the review tabs, opened at a section (the toolbar's section picker, or a
 *  Spec note's link from the Portal and Admin views). */
export function ComponentsView({ section, onSection }: { section: string; onSection: (id: SectionId) => void }) {
  const tab = sectionOf(section)?.tab ?? "components"
  // A chosen section scrolls into view; a tab's first section is the top of the page. Again once the
  // layout settles (the next frame, then the web fonts), since both move the section.
  useEffect(() => {
    let live = true
    const scroll = () => {
      if (!live) return
      if (section === firstSectionOf(tab)) window.scrollTo({ top: 0 })
      else document.getElementById(section)?.scrollIntoView({ block: "start" })
    }
    scroll()
    requestAnimationFrame(scroll)
    void document.fonts.ready.then(scroll)
    return () => {
      live = false
    }
  }, [section, tab])
  return (
    <div className="mx-auto grid max-w-content-max grid-cols-1 gap-8 px-4 py-10 sm:px-6">
      {/* In a <section>, so this page's header is not a second "banner" next to the app frames'. */}
      <section>
        <PageHeader
          title="Design system review"
          description="Real @hey-jairus/ui components. Switch device, palette, mode, radius, density and mobile mode above; everything below follows."
        />
      </section>
      <Tabs value={tab} onValueChange={(next) => onSection(firstSectionOf(next))}>
        <TabsList>
          {COMPONENT_TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="foundations" className="pt-6">
          <Foundations />
        </TabsContent>
        <TabsContent value="components" className="pt-6">
          <Components />
        </TabsContent>
        <TabsContent value="auth" className="pt-6">
          <AuthPattern />
        </TabsContent>
        <TabsContent value="a11y" className="pt-6">
          <Report />
        </TabsContent>
      </Tabs>
    </div>
  )
}
