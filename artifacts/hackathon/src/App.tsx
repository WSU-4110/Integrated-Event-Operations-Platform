import { useEffect, useMemo, useState } from "react";
import type { ReactNode, ChangeEvent, FormEvent } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuth } from "@workspace/replit-auth-web";
import {
  useCheckRegistration,
  useCheckInRegistration,
  useUndoCheckIn,
  useGetAttendanceCorrections,
  getGetAttendanceCorrectionsQueryKey,
  useDeleteRegistration,
  useResendConfirmation,
  useSendVerificationCode,
  useUpdateRegistration,
  useUpdateRegistrationStatus,
  useGetRegistrationHistory,
  getGetRegistrationHistoryQueryKey,
  useGetAdminStats,
  useListRegistrations,
  useSubmitRegistration,
  getCheckRegistrationQueryKey,
  getGetAdminStatsQueryKey,
  getListRegistrationsQueryKey,
  type Registration as AdminRegistration,
  type ListRegistrationsCheckIn,
  type ListRegistrationsClassStanding,
  type ListRegistrationsDiscord,
  type RegistrationUpdateInput,
} from "@workspace/api-client-react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Code2,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Gift,
  GraduationCap,
  Instagram,
  Linkedin,
  Loader2,
  LocateFixed,
  Mail,
  Menu,
  Monitor,
  Network,
  PencilLine,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react";
import logoPrimary from "@assets/brand/builderwars-primary.svg";
import logoSecondary from "@assets/brand/builderwars-secondary.svg";
import logoSubmark from "@assets/brand/builderwars-submark.svg";
import informationPacket from "@assets/BuilderWars_Information_Packet.pdf";
import sponsorshipPacket from "@assets/BuilderWars_Sponsorship_Packet.pdf";
import awsLogo from "@assets/sponsors/aws.png";
import freeWiliLogo from "@assets/sponsors/free-wili.webp";
import essLogo from "@assets/sponsors/wsu-engineering-student-senate.png";
import newlabLogo from "@assets/sponsors/newlab.webp";
import fordLogo from "@assets/sponsors/ford.png";
import redBullLogo from "@assets/sponsors/red-bull.webp";
import mochiCoLogo from "@assets/sponsors/mochi-co.png";
import districtDetroitLogo from "@assets/sponsors/district-detroit-opportunity-center.png";
import wingSnobLogo from "@assets/sponsors/wing-snob-dearborn.webp";
import cedarlandLogo from "@assets/sponsors/cedarland-bakery.webp";
import pitStopLogo from "@assets/sponsors/pit-stop-eatery.webp";
import { Switch, Route } from "wouter";
import { EVENT_CONFIG, FAQ, SCHEDULE } from "@/config/event";
import NotFound from "@/pages/not-found";
import { OrganizerEventContent, PublishedEventContent } from "@/components/EventContent";
import { ChatWidget } from "@/components/ChatWidget";
import { FeedbackPage, OrganizerFeedback } from "@/components/Feedback";
import "./index.css";

const queryClient = new QueryClient();
const nav = [
  ["About", "#about"],
  ["Schedule", "#schedule"],
  ["Prizes", "#prizes"],
  ["Sponsors", "#sponsors"],
  ["FAQ", "#faq"],
];
const Icon = ({ children }: { children: ReactNode }) => (
  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#111418] text-[#a78bfa]">
    {children}
  </span>
);
const Divider = ({ icon }: { icon: ReactNode }) => (
  <div className="divider">{icon}</div>
);
function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="fixed top-0 z-50 w-full border-b border-[#292e36]/80 bg-[#111418]/90 backdrop-blur-xl">
      <div className="container-shell relative flex h-[72px] items-center justify-between">
        <div className="flex items-center gap-5">
          <a
            href="https://www.wayneaws.dev/events"
            className="flex items-center gap-1.5 text-xs text-[#7d848e] transition hover:text-[#a78bfa]"
            data-testid="link-student-hub"
          >
            <ArrowLeft size={13} />
            Student Hub
          </a>
          <a
            href="#top"
            className="flex items-center text-sm font-bold tracking-[.14em] text-[#a78bfa]"
            data-testid="link-logo"
          >
            <img
              src={logoSecondary}
              alt="BuilderWars"
              className="h-5 w-auto sm:h-6"
            />
          </a>
        </div>
        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 md:flex">
          {nav.map(([label, href], i) => (
            <a
              key={href}
              href={href}
              className={`relative py-6 text-sm text-[#9ca3af] transition hover:text-[#a78bfa] ${i === 0 ? "text-[#a78bfa]" : ""}`}
              data-testid={`link-nav-${label.toLowerCase()}`}
            >
              {label}
              {i === 0 && (
                <span className="absolute bottom-[17px] left-0 right-0 mx-auto h-px bg-[#a78bfa]" />
              )}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          <a
            href="#register"
            className="btn btn-primary !min-h-[38px]"
            data-testid="link-join-header"
          >
            Register
          </a>
        </div>
        <button
          className="text-[#a78bfa] md:hidden"
          onClick={() => setOpen(!open)}
          data-testid="button-mobile-menu"
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <div className="border-t border-[#292e36] bg-[#111418] p-6 md:hidden">
          <nav className="flex flex-col gap-5">
            {nav.map(([label, href]) => (
              <a
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className="text-lg text-[#e7e5df]"
                data-testid={`link-mobile-${label.toLowerCase()}`}
              >
                {label}
              </a>
            ))}
            <a
              href="#register"
              onClick={() => setOpen(false)}
              className="btn btn-primary"
              data-testid="link-mobile-join"
            >
              Register
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
function Countdown() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = Math.max(0, EVENT_CONFIG.targetDate.getTime() - now.getTime());
  const values = [
    Math.floor(diff / 86400000),
    Math.floor(diff / 3600000) % 24,
    Math.floor(diff / 60000) % 60,
    Math.floor(diff / 1000) % 60,
  ];
  return (
    <div className="mt-12">
      <p className="eyebrow mb-4 text-center">The clock is already running</p>
      <div className="mx-auto grid max-w-[510px] grid-cols-4 gap-2 sm:gap-3">
        {values.map((v, i) => (
          <div className="panel px-2 py-4 text-center" key={i}>
            <strong
              className="block font-mono text-2xl font-semibold tracking-tight text-[#a78bfa] sm:text-3xl"
              data-testid={`text-countdown-${i}`}
            >
              {String(v).padStart(2, "0")}
            </strong>
            <span className="mt-1 block text-[10px] uppercase tracking-[.15em] text-[#7d848e]">
              {["Days", "Hours", "Minutes", "Seconds"][i]}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
function Hero() {
  return (
    <section
      id="top"
      className="relative flex min-h-[760px] items-center overflow-hidden pt-20"
    >
      <div className="glow -left-32 top-16 h-80 w-80" />
      <div className="glow right-[-90px] top-28 h-[420px] w-[420px]" />
      <div className="glow left-[38%] top-[42%] h-64 w-64" />
      <div className="glow bottom-[-100px] left-[10%] h-72 w-72" />
      <div className="glow bottom-[-80px] right-[15%] h-64 w-64" />
      <div className="container-shell relative text-center">
        <p className="eyebrow">The build starts here</p>
        <h1 className="mx-auto mt-8 w-[min(100%,420px)]">
          <img
            src={logoPrimary}
            alt="BuilderWars Hackathon"
            className="h-auto w-full"
          />
        </h1>
        <p className="mt-7 text-lg font-semibold tracking-wide text-[#a78bfa] sm:text-xl">
          {EVENT_CONFIG.tagline}
        </p>
        <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-[#9ca3af]">
          A high-stakes sprint for curious minds, brave ideas, and the teams
          that refuse to ship ordinary. Hosted by the AWS Student Builder Group
          at Wayne State University.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-5 text-sm text-[#9ca3af]">
          <span className="flex items-center gap-2">
            <CalendarDays size={16} className="text-[#a78bfa]" />
            {EVENT_CONFIG.date}
          </span>
          <span className="hidden h-5 w-px bg-[#343941] sm:block" />
          <span className="flex items-center gap-2">
            <LocateFixed size={16} className="text-[#a78bfa]" />
            {EVENT_CONFIG.location}
          </span>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a
            href="#register"
            className="btn btn-primary"
            data-testid="link-hero-join"
          >
            Register <ArrowRight size={16} />
          </a>
          <a
            href="#about"
            className="btn btn-ghost"
            data-testid="link-hero-learn"
          >
            Learn More
          </a>
        </div>
        <Countdown />
      </div>
      <a
        href="#about"
        className="absolute bottom-8 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 text-[10px] tracking-[.25em] text-[#7d848e]"
        data-testid="link-explore"
      >
        EXPLORE <ArrowDown size={15} className="float text-[#a78bfa]" />
      </a>
    </section>
  );
}
function SectionHeading({
  label,
  title,
  copy,
  icon,
}: {
  label: string;
  title: string;
  copy: string;
  icon: ReactNode;
}) {
  return (
    <div className="section-heading">
      <Divider icon={icon} />
      <p className="eyebrow mt-5">{label}</p>
      <h2 className="display text-[#f7f4ed]">{title}</h2>
      <p>{copy}</p>
    </div>
  );
}
const info = [
  ["Date", EVENT_CONFIG.date, CalendarDays],
  ["Location", EVENT_CONFIG.location, LocateFixed],
  ["Duration", EVENT_CONFIG.duration, Clock3],
  ["Team Size", EVENT_CONFIG.teamSize, Users],
  ["Eligibility", EVENT_CONFIG.eligibility, GraduationCap],
  ["Cost", EVENT_CONFIG.cost, Trophy],
] as const;
function About() {
  return (
    <>
      <section id="about" className="section">
        <div className="container-shell">
          <SectionHeading
            label="01 / THE BRIEF"
            title="Make something worth remembering."
            copy="This is not a conference. It is a focused, generous 24-hour window to turn a sharp idea into a working reality."
            icon={<Code2 size={17} />}
          />
          <div className="grid gap-4 md:grid-cols-3">
            {[
              [
                "What Is It",
                "A concentrated build sprint where ambition has a deadline and every team leaves with a story.",
                Monitor,
              ],
              [
                "Who Is It For",
                "Currently enrolled college or university students who are passionate about development and career readiness.",
                Users,
              ],
              [
                "Why Participate",
                "Find your people, meet working mentors, and put a real artifact in the world.",
                Flag,
              ],
            ].map(([t, d, I], i) => (
              <article
                className="panel p-6"
                key={t as string}
                data-testid={`card-about-${i}`}
              >
                <Icon>
                  <I size={19} />
                </Icon>
                <h3 className="mt-7 text-lg font-semibold text-[#f7f4ed]">
                  {t as string}
                </h3>
                <p className="mt-3 text-sm leading-7 text-[#9ca3af]">
                  {d as string}
                </p>
              </article>
            ))}
          </div>
          <div className="mt-14 grid grid-cols-3 divide-x divide-[#2a3039] text-center">
            <div>
              <b className="font-mono text-3xl text-[#a78bfa] sm:text-5xl">
                24
              </b>
              <p className="mt-2 text-xs uppercase tracking-[.18em] text-[#7d848e]">
                Hours
              </p>
            </div>
            <div>
              <b className="font-mono text-3xl text-[#a78bfa] sm:text-5xl">
                1–4
              </b>
              <p className="mt-2 text-xs uppercase tracking-[.18em] text-[#7d848e]">
                Teammates
              </p>
            </div>
            <div>
              <b className="font-mono text-3xl text-[#a78bfa] sm:text-5xl">
                $0
              </b>
              <p className="mt-2 text-xs uppercase tracking-[.18em] text-[#7d848e]">
                To enter
              </p>
            </div>
          </div>
          <div className="mt-8 text-center">
            <a
              href={informationPacket}
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost"
              data-testid="link-event-information-packet"
            >
              <FileText size={16} />
              Read the event information packet <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </section>
      <section
        id="details"
        className="section border-y border-[#252a32] bg-[#15191f]"
      >
        <div className="container-shell">
          <SectionHeading
            label="02 / KNOW BEFORE YOU GO"
            title="The useful details."
            copy="Everything you need to decide if this is your weekend."
            icon={<FileText size={17} />}
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {info.map(([t, v, I]) => (
              <div className="panel flex gap-4 p-5" key={t}>
                <Icon>
                  <I size={18} />
                </Icon>
                <div>
                  <p className="eyebrow !text-[10px]">{t}</p>
                  <p className="mt-2 text-sm leading-6 text-[#e7e5df]">{v}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
function Schedule() {
  const dayOne = SCHEDULE.filter((item) => item.time.startsWith("Sat"));
  const dayTwo = SCHEDULE.filter((item) => item.time.startsWith("Sun"));
  const Timeline = ({ items }: { items: typeof SCHEDULE }) => (
    <>
      {items.map((item, i) => (
        <div
          className="grid grid-cols-[105px_26px_1fr] gap-3 sm:grid-cols-[150px_32px_1fr] sm:gap-4"
          key={`${item.time}-${item.event}`}
        >
          <div className="pt-1 text-right font-mono text-[10px] leading-5 text-[#a78bfa] sm:text-xs">
            {item.time}
          </div>
          <div className="relative flex justify-center">
            <span className="z-10 mt-1 h-3 w-3 rounded-full border-2 border-[#a78bfa] bg-[#111418]" />
            <span
              className={`absolute top-4 h-full w-px bg-[#2d2840] ${i === items.length - 1 ? "hidden" : ""}`}
            />
          </div>
          <article className="panel mb-4 p-4 sm:p-5">
            <h3 className="font-semibold text-[#f7f4ed]">{item.event}</h3>
            <p className="mt-2 text-sm leading-6 text-[#9ca3af]">
              {item.description}
            </p>
          </article>
        </div>
      ))}
    </>
  );
  return (
    <section id="schedule" className="section">
      <div className="container-shell">
        <SectionHeading
          label="03 / THE RUN OF SHOW"
          title="A deadline with rhythm."
          copy="Show up ready. We will take care of the momentum."
          icon={<CalendarDays size={17} />}
        />
        <div className="mx-auto max-w-3xl">
          <div>
            <p className="eyebrow mb-5">Day One · Saturday, November 14</p>
            <Timeline items={dayOne} />
          </div>
          <div className="mt-8 border-t border-[#3a4048] pt-8">
            <p className="eyebrow mb-5">Day Two · Sunday, November 15</p>
            <Timeline items={dayTwo} />
          </div>
        </div>
      </div>
    </section>
  );
}
// Gold, silver, and bronze, matching the sponsor tier colors.
const PLACE_PRIZES = [
  { place: "1st place", amount: "$1,000", color: "#fbbf24" },
  { place: "2nd place", amount: "$500", color: "#cbd5e1" },
  { place: "3rd place", amount: "$250", color: "#d08b5b" },
];
const TRACK_PRIZES = [
  {
    track: "AWS track",
    name: "Most Impactful AI Architecture on AWS",
    amount: "$500",
    perk: "AWS credits for every team member",
  },
  {
    track: "FREE-WILi track",
    name: "The Deep End Challenge",
    amount: "$250",
    perk: "A FREE-WILi OG and Accessory Kit for every team member. Runner-up team members get a FREE-WILi 2 T-shirt",
  },
];
function Prizes() {
  return (
    <section
      id="prizes"
      className="section border-y border-[#252a32] bg-[#15191f]"
    >
      <div className="container-shell">
        <SectionHeading
          label="04 / THE UPSIDE"
          title="$2,500+ in prizes."
          copy="Amazon gift cards for the top 3 teams and two sponsor tracks, plus perks for every member of a winning track team."
          icon={<Gift size={17} />}
        />
        <div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-3">
          {PLACE_PRIZES.map(({ place, amount, color }) => (
            <div
              key={place}
              className="panel border-t-4 p-6 text-center"
              style={{ borderTopColor: color }}
              data-testid={`prize-${place.split(" ")[0]}`}
            >
              <Trophy size={22} className="mx-auto" style={{ color }} />
              <p
                className="mt-3 text-xs font-bold uppercase tracking-[.2em]"
                style={{ color }}
              >
                {place}
              </p>
              <p className="mt-2 font-mono text-4xl" style={{ color }}>
                {amount}
              </p>
              <p className="mt-2 text-xs text-[#9ca3af]">Amazon gift card</p>
            </div>
          ))}
        </div>
        <div className="mx-auto mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
          {TRACK_PRIZES.map(({ track, name, amount, perk }) => (
            <div
              key={track}
              className="panel border-t-4 border-t-[#a78bfa] p-6"
            >
              <p className="eyebrow">{track}</p>
              <p className="mt-2 font-semibold text-[#f7f4ed]">{name}</p>
              <p className="mt-3 font-mono text-3xl text-[#a78bfa]">
                {amount}
                <span className="ml-2 font-sans text-xs text-[#9ca3af]">
                  Amazon gift card
                </span>
              </p>
              <p className="mt-2 text-sm leading-6 text-[#e7e5df]">+ {perk}</p>
            </div>
          ))}
        </div>
        <div className="panel mx-auto mt-4 max-w-3xl p-6 text-sm leading-6 text-[#9ca3af]">
          <p>
            <span className="font-semibold text-[#f7f4ed]">
              More chances to win:
            </span>{" "}
            gift card raffles during workshops and more prizes at game night.
          </p>
          <p className="mt-2">
            Gift cards are per team and split evenly among teammates. Tracks
            are optional, so build anything you want. Enter one track, both, or
            neither; a project can win a track prize and a top-3 prize.
          </p>
        </div>
      </div>
    </section>
  );
}
type Sponsor = {
  id: string;
  name: string;
  url?: string;
  logo?: string;
  logoClassName?: string;
  note?: string;
};
const GOLD_SPONSORS: Sponsor[] = [
  {
    id: "aws",
    name: "Amazon Web Services",
    url: "https://aws.amazon.com/",
    logo: awsLogo,
    logoClassName: "h-12 w-auto object-contain",
  },
  {
    id: "free-wili",
    name: "FREE WILI",
    url: "https://freewili.com/",
    logo: freeWiliLogo,
    logoClassName: "h-16 w-auto object-contain",
  },
  {
    id: "wsu-ess",
    name: "Wayne State Engineering Student Senate",
    url: "https://www.instagram.com/wsu_ess/",
    logo: essLogo,
    logoClassName: "h-20 w-20 rounded-full object-cover",
  },
  {
    id: "newlab",
    name: "Newlab",
    url: "https://www.newlab.com/",
    logo: newlabLogo,
    logoClassName: "h-10 w-auto object-contain",
  },
];
const BRONZE_SPONSORS: Sponsor[] = [
  {
    id: "ford",
    name: "Ford",
    url: "https://www.ford.com/",
    logo: fordLogo,
    logoClassName: "h-14 w-auto object-contain",
  },
];
const FUEL_SPONSORS: Sponsor[] = [
  {
    id: "red-bull",
    name: "Red Bull",
    url: "https://www.redbull.com/",
    logo: redBullLogo,
    logoClassName: "h-16 w-auto object-contain",
  },
  {
    id: "mochi-co",
    name: "Mochi Co",
    url: "https://www.instagram.com/mochicodearborn/",
    logo: mochiCoLogo,
    logoClassName: "h-14 w-auto max-w-full object-contain",
  },
  {
    id: "district-detroit-opportunity-center",
    name: "The District Detroit Opportunity Center",
    url: "https://thedistrictdetroitoc.com/",
    logo: districtDetroitLogo,
    logoClassName: "h-20 w-20 object-contain",
    note: "Little Caesars Pizza donation compliments of The District Detroit Opportunity Center",
  },
  {
    id: "cedarland-bakery",
    name: "Cedarland Bakery",
    url: "https://cedarlandbakery.org/",
    logo: cedarlandLogo,
    logoClassName: "h-20 w-auto object-contain",
  },
  {
    id: "wing-snob-dearborn",
    name: "Wing Snob Dearborn",
    url: "https://www.instagram.com/wingsnobdearborn/",
    logo: wingSnobLogo,
    logoClassName: "h-20 w-auto object-contain",
  },
  {
    id: "pit-stop-eatery",
    name: "Pit Stop Eatery",
    url: "https://www.thepitstopeatery.com/",
    logo: pitStopLogo,
    logoClassName: "h-20 w-auto object-contain",
  },
];
function SponsorCard({ sponsor }: { sponsor: Sponsor }) {
  const content = (
    <>
      <div className="flex h-20 items-center justify-center">
        {sponsor.logo ? (
          <img
            src={sponsor.logo}
            alt={`${sponsor.name} logo`}
            className={sponsor.logoClassName}
          />
        ) : (
          // No logo yet: the name is the wordmark.
          <span className="display text-2xl text-[#f7f4ed]">
            {sponsor.name}
            {sponsor.url && (
              <ExternalLink size={14} className="ml-2 inline text-[#a78bfa]" />
            )}
          </span>
        )}
      </div>
      {sponsor.logo && (
        <p className="mt-4 text-sm font-semibold text-[#f7f4ed]">
          {sponsor.name}
          {sponsor.url && (
            <ExternalLink size={12} className="ml-1.5 inline text-[#a78bfa]" />
          )}
        </p>
      )}
      {sponsor.note && (
        <p className="mt-2 text-xs leading-5 text-[#9ca3af]">{sponsor.note}</p>
      )}
    </>
  );
  const className =
    "panel flex min-h-[170px] flex-col items-center justify-center p-6 text-center";
  return sponsor.url ? (
    <a
      href={sponsor.url}
      target="_blank"
      rel="noreferrer"
      className={`${className} transition hover:border-[#a78bfa]/50`}
      data-testid={`link-sponsor-${sponsor.id}`}
    >
      {content}
    </a>
  ) : (
    <div className={className} data-testid={`card-sponsor-${sponsor.id}`}>
      {content}
    </div>
  );
}
function SponsorGroup({
  label,
  labelClassName,
  copy,
  sponsors,
  gridClassName,
}: {
  label: string;
  labelClassName: string;
  copy?: string;
  sponsors: Sponsor[];
  gridClassName: string;
}) {
  return (
    <div className="mx-auto mt-10 max-w-3xl">
      <h3
        className={`text-center text-sm font-bold uppercase tracking-[.2em] ${labelClassName}`}
      >
        {label}
      </h3>
      {copy && (
        <p className="mt-2 text-center text-sm text-[#9ca3af]">{copy}</p>
      )}
      <div className={`mt-5 grid gap-4 ${gridClassName}`}>
        {sponsors.map((sponsor) => (
          <SponsorCard key={sponsor.id} sponsor={sponsor} />
        ))}
      </div>
    </div>
  );
}
function Sponsors() {
  return (
    <section id="sponsors" className="section">
      <div className="container-shell">
        <SectionHeading
          label="05 / BACKED BY"
          title="Our sponsors."
          copy="These partners help make the build possible. More sponsors will be announced soon."
          icon={<Network size={17} />}
        />
        <SponsorGroup
          label="Gold"
          labelClassName="text-[#fbbf24]"
          sponsors={GOLD_SPONSORS}
          gridClassName="sm:grid-cols-2"
        />
        <SponsorGroup
          label="Bronze"
          labelClassName="text-[#d08b5b]"
          sponsors={BRONZE_SPONSORS}
          gridClassName="mx-auto max-w-sm"
        />
        <SponsorGroup
          label="Fuel"
          labelClassName="text-[#a78bfa]"
          copy="Keeping builders fed and caffeinated for all 24 hours."
          sponsors={FUEL_SPONSORS}
          gridClassName="sm:grid-cols-3"
        />
        <div className="panel mx-auto mt-10 flex max-w-3xl flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="eyebrow">Interested in partnering?</p>
            <p className="mt-2 text-sm leading-6 text-[#9ca3af]">
              Explore sponsorship packages and ways to support the next
              generation of cloud talent at Wayne State.
            </p>
          </div>
          <a
            href={sponsorshipPacket}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary shrink-0"
            data-testid="link-sponsorship-packet"
          >
            <FileText size={16} />
            View sponsorship packet <ExternalLink size={14} />
          </a>
        </div>
      </div>
    </section>
  );
}
function Faq() {
  const [active, setActive] = useState<number | null>(null);
  return (
    <section
      id="faq"
      className="section border-y border-[#252a32] bg-[#15191f]"
    >
      <div className="container-shell">
        <SectionHeading
          label="06 / GOOD QUESTIONS"
          title="Before you commit."
          copy="The short version, without the fine print."
          icon={<FileText size={17} />}
        />
        <div className="mx-auto max-w-3xl">
          {FAQ.map((item, i) => (
            <div className="border-b border-[#2a3039]" key={item.q}>
              <button
                className="flex w-full items-center justify-between gap-5 py-5 text-left"
                onClick={() => setActive(active === i ? null : i)}
                data-testid={`button-faq-${i}`}
              >
                <span className="font-medium text-[#f7f4ed]">{item.q}</span>
                <ChevronDown
                  size={18}
                  className={`shrink-0 text-[#a78bfa] transition ${active === i ? "rotate-180" : ""}`}
                />
              </button>
              {active === i && (
                <p className="pb-5 pr-8 text-sm leading-7 text-[#9ca3af]">
                  {item.a}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
type RegistrationForm = {
  name: string;
  email: string;
  school: string;
  class_standing: "freshman" | "sophomore" | "junior" | "senior" | "graduate";
  experience_level: "beginner" | "intermediate" | "advanced" | "professional";
  discord_username: string;
  team_status: "" | "has_team" | "looking" | "solo";
  team_name: string;
};
const ALREADY_REGISTERED =
  "That email is already registered. Check your inbox for the confirmation, or contact awssbg@wayne.edu.";
function Registration() {
  const [form, setForm] = useState<RegistrationForm>({
    name: "",
    email: "",
    school: "",
    class_standing: "freshman",
    experience_level: "beginner",
    discord_username: "",
    team_status: "",
    team_name: "",
  });
  const [result, setResult] = useState<{ emailSent: boolean } | null>(null);
  const [error, setError] = useState("");
  const [attempted, setAttempted] = useState(false);
  const validEmail = /^[^\s@]+@[^\s@]+\.edu$/i.test(form.email);
  const fieldErrors = {
    name: form.name.trim() ? "" : "Enter your full name.",
    email: validEmail ? "" : "Enter a valid school email ending in .edu.",
    school: form.school.trim() ? "" : "Enter your school.",
    discord_username: form.discord_username.trim().length >= 2 ? "" : "Enter your Discord username.",
    team_status: form.team_status ? "" : "Choose a team status.",
  };
  function fieldError(name: keyof typeof fieldErrors) {
    return attempted ? fieldErrors[name] : "";
  }
  function errorAttributes(name: keyof typeof fieldErrors) {
    const invalid = Boolean(fieldError(name));
    return {
      "aria-invalid": invalid || undefined,
      "aria-describedby": invalid ? `registration-${name}-error` : undefined,
    };
  }
  function errorMessage(name: keyof typeof fieldErrors) {
    const message = fieldError(name);
    return message && (
      <span id={`registration-${name}-error`} className="mt-1 block text-xs text-red-400">
        {message}
      </span>
    );
  }
  const check = useCheckRegistration(
    { email: form.email || "invalid@example.com" },
    {
      query: {
        enabled: validEmail,
        queryKey: getCheckRegistrationQueryKey({
          email: form.email || "invalid@example.com",
        }),
      },
    },
  );
  const submit = useSubmitRegistration();
  const change = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setAttempted(true);
    const firstInvalid = Object.keys(fieldErrors).find(
      (name) => fieldErrors[name as keyof typeof fieldErrors],
    );
    if (firstInvalid || !form.team_status) {
      if (firstInvalid && e.currentTarget instanceof HTMLFormElement) {
        const field = e.currentTarget.elements.namedItem(firstInvalid);
        if (field instanceof HTMLElement) field.focus();
      }
      return;
    }
    if (check.data?.registered) {
      setError(ALREADY_REGISTERED);
      return;
    }
    submit.mutate(
      {
        data: {
          name: form.name,
          email: form.email,
          school: form.school,
          class_standing: form.class_standing,
          experience_level: form.experience_level,
          discord_username: form.discord_username,
          team_status: form.team_status,
          team_name:
            form.team_status === "has_team" ? form.team_name || null : null,
        },
      },
      {
        onSuccess: (data) =>
          setResult({ emailSent: data.confirmation_email_sent }),
        onError: (err) =>
          setError(
            getApiErrorStatus(err) === 409
              ? ALREADY_REGISTERED
              : "We couldn't save your registration. Please try again.",
          ),
      },
    );
  };
  return (
    <section id="register" className="section">
      <div className="container-shell">
        <SectionHeading
          label="07 / YOUR MOVE"
          title="Register for BuilderWars."
          copy="Free for currently enrolled college and university students. After you register, join our Discord to get event updates and team channels."
          icon={<Mail size={17} />}
        />
        <div className="panel mx-auto max-w-2xl p-6 sm:p-9">
          {result ? (
            <div className="py-12 text-center" data-testid="status-registered">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#7c3aed] text-white">
                <Check size={26} />
              </div>
              <h3 className="display mt-6 text-3xl text-[#f7f4ed]">
                Thanks for registering!
              </h3>
              <p className="mx-auto mt-3 max-w-md text-[#9ca3af]">
                Next, join the BuilderWars Discord. Event updates, resources,
                and team channels are there. Verify in #how-to-verify, then use{" "}
                <span className="font-mono text-[#e7e5df]">/verify</span> with
                the email you just registered with.
              </p>
              <a
                href={EVENT_CONFIG.discordInviteUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary mt-6"
                data-testid="link-registered-discord"
              >
                Join the Discord <ExternalLink size={14} />
              </a>
              <p className="mx-auto mt-5 max-w-md text-sm text-[#7d848e]">
                {result.emailSent
                  ? "We also emailed you these steps. If the email isn't in your school inbox within a few minutes, check your junk or spam folder, and mark it as not junk so our next emails reach you. Questions? Email awssbg@wayne.edu."
                  : "We couldn't send your confirmation email right away, but your registration is saved. If no email arrives, contact awssbg@wayne.edu."}
              </p>
            </div>
          ) : (
            <form noValidate onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="eyebrow !text-[10px]">Full name *</span>
                <input
                  name="name"
                  value={form.name}
                  onChange={change}
                  placeholder="Your name"
                  autoComplete="name"
                  className="field"
                  data-testid="input-name"
                  {...errorAttributes("name")}
                />
                {errorMessage("name")}
              </label>
              <label>
                <span className="eyebrow !text-[10px]">
                  School email * (.edu)
                </span>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={change}
                  placeholder="you@university.edu"
                  autoComplete="email"
                  className="field"
                  data-testid="input-email"
                  {...errorAttributes("email")}
                />
                {errorMessage("email")}
              </label>
              <label>
                <span className="eyebrow !text-[10px]">School *</span>
                <input
                  name="school"
                  value={form.school}
                  onChange={change}
                  placeholder="Your college or university"
                  className="field"
                  data-testid="input-school"
                  {...errorAttributes("school")}
                />
                {errorMessage("school")}
              </label>
              <label>
                <span className="eyebrow !text-[10px]">Class standing *</span>
                <select
                  name="class_standing"
                  value={form.class_standing}
                  onChange={change}
                  className="field"
                  data-testid="select-class-standing"
                >
                  <option value="freshman">Freshman</option>
                  <option value="sophomore">Sophomore</option>
                  <option value="junior">Junior</option>
                  <option value="senior">Senior</option>
                  <option value="graduate">Graduate Student</option>
                </select>
              </label>
              <label>
                <span className="eyebrow !text-[10px]">Experience level *</span>
                <select
                  name="experience_level"
                  value={form.experience_level}
                  onChange={change}
                  className="field"
                  data-testid="select-experience"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                  <option value="professional">Professional</option>
                </select>
              </label>
              <label>
                <span className="eyebrow !text-[10px]">Discord username *</span>
                <input
                  name="discord_username"
                  value={form.discord_username}
                  onChange={change}
                  placeholder="yourname"
                  className="field"
                  data-testid="input-discord"
                  {...errorAttributes("discord_username")}
                />
                {errorMessage("discord_username")}
                <span className="mt-1 block text-[11px] leading-4 text-[#7d848e]">
                  Your username, not your display name. You'll verify with it in
                  our Discord.
                </span>
              </label>
              <label>
                <span className="eyebrow !text-[10px]">Team *</span>
                <select
                  name="team_status"
                  value={form.team_status}
                  onChange={change}
                  className="field"
                  data-testid="select-team-status"
                  {...errorAttributes("team_status")}
                >
                  <option value="" disabled>
                    Choose one
                  </option>
                  <option value="has_team">I have a team</option>
                  <option value="looking">I'm looking for a team</option>
                  <option value="solo">I'll compete solo</option>
                </select>
                {errorMessage("team_status")}
              </label>
              {form.team_status === "has_team" && (
                <label className="sm:col-span-2">
                  <span className="eyebrow !text-[10px]">
                    Team name (optional)
                  </span>
                  <input
                    name="team_name"
                    value={form.team_name}
                    onChange={change}
                    placeholder="If you've picked one"
                    className="field"
                    data-testid="input-team-name"
                  />
                </label>
              )}
              <p
                className="sm:col-span-2 text-xs leading-5 text-[#7d848e]"
                data-testid="text-data-use-notice"
              >
                We use this information only to run BuilderWars: reviewing
                registrations, verifying you in our Discord server, check-in,
                and event planning. Organizers can see it; sponsors only receive
                totals, never your details. Questions or removal requests:
                awssbg@wayne.edu.
              </p>
              {error && (
                <p
                  role="alert"
                  className="sm:col-span-2 text-sm text-red-400"
                  data-testid="status-registration-error"
                >
                  {error}
                </p>
              )}
              <button
                type="submit"
                className="btn btn-primary sm:col-span-2"
                disabled={submit.isPending}
                data-testid="button-submit-registration"
              >
                {submit.isPending ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Registering
                  </>
                ) : (
                  <>
                    Register <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
function Footer() {
  return (
    <footer className="border-t border-[#252a32] bg-[#0e1114] py-14">
      <div className="container-shell grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <img
            src={logoSecondary}
            alt={EVENT_CONFIG.name}
            className="h-6 w-auto"
          />
          <p className="mt-4 max-w-[220px] text-sm leading-6 text-[#7d848e]">
            A weekend for people who would rather make the future than wait for
            it.
          </p>
        </div>
        <div>
          <p className="eyebrow">Quick links</p>
          <div className="mt-4 flex flex-col gap-3 text-sm text-[#9ca3af]">
            {nav.map(([l, h]) => (
              <a href={h} key={h} className="hover:text-[#a78bfa]">
                {l}
              </a>
            ))}
          </div>
        </div>
        <div>
          <p className="eyebrow">Contact</p>
          <div className="mt-4 flex flex-col gap-3 text-sm text-[#9ca3af]">
            <a
              href={`mailto:${EVENT_CONFIG.contactEmail}`}
              className="hover:text-[#a78bfa]"
            >
              {EVENT_CONFIG.contactEmail}
            </a>
            <a
              href={EVENT_CONFIG.discordInviteUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#a78bfa]"
            >
              BuilderWars Discord
            </a>
            <a
              href={EVENT_CONFIG.mainWebsiteUrl}
              className="hover:text-[#a78bfa]"
            >
              Our Main Website
            </a>
            <button
              onClick={() => {
                window.location.href = "/api/login?returnTo=%2Fadmin";
              }}
              className="w-fit text-left transition hover:text-[#a78bfa]"
              data-testid="button-footer-admin"
            >
              Admin Access
            </button>
          </div>
        </div>
        <div>
          <p className="eyebrow">Follow the signal</p>
          <div className="mt-4 flex gap-3">
            <a
              href={EVENT_CONFIG.socialLinks.meetup}
              className="btn btn-ghost !h-10 !min-h-0 !w-10 !p-0"
              aria-label="Meetup.com"
              title="Meetup.com"
            >
              <img
                src="https://cdn.simpleicons.org/meetup/a78bfa"
                alt="Meetup.com logo"
                className="h-4 w-4"
              />
            </a>
            <a
              href={EVENT_CONFIG.socialLinks.instagram}
              className="btn btn-ghost !h-10 !min-h-0 !w-10 !p-0"
              aria-label="Instagram"
            >
              <Instagram size={15} />
            </a>
            <a
              href={EVENT_CONFIG.socialLinks.linkedin}
              className="btn btn-ghost !h-10 !min-h-0 !w-10 !p-0"
              aria-label="LinkedIn"
            >
              <Linkedin size={15} />
            </a>
          </div>
        </div>
      </div>
      <div className="container-shell mt-12 border-t border-[#252a32] pt-6 text-xs text-[#68717b]">
        © 2026 {EVENT_CONFIG.name}. All rights reserved.
      </div>
    </footer>
  );
}
function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <About />
        <Schedule />
        <PublishedEventContent
          heading={
            <SectionHeading
              label="LATEST / UPDATES"
              title="Announcements."
              copy="News from the organizers, plus the links you'll need this weekend."
              icon={<Mail size={17} />}
            />
          }
        />
        <Prizes />
        <Sponsors />
        <Faq />
        <Registration />
      </main>
      <Footer />
      <ChatWidget />
    </>
  );
}
function getApiErrorStatus(error: unknown) {
  if (typeof error !== "object" || error === null || !("status" in error))
    return null;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : null;
}

function AdminGate() {
  const { isLoading, isAuthenticated } = useAuth();
  const access = useGetAdminStats({
    query: { queryKey: getGetAdminStatsQueryKey(), enabled: isAuthenticated },
  });
  const accessStatus = getApiErrorStatus(access.error);
  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      window.location.href = "/api/login?returnTo=%2Fadmin";
      return;
    }
    if (accessStatus === 401) {
      window.location.href = "/api/login?returnTo=%2Fadmin";
      return;
    }
    if (accessStatus === 403) {
      window.location.replace("/");
    }
  }, [isLoading, isAuthenticated, accessStatus]);
  if (isLoading || !isAuthenticated || access.isLoading)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111418] text-[#a78bfa]">
        <Loader2 className="animate-spin" />
      </div>
    );
  if (access.isError)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111418] p-5">
        <div className="panel max-w-md p-10 text-center">
          <h1 className="display text-3xl text-[#f7f4ed]">
            Admin access unavailable
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#9ca3af]">
            We could not verify this dashboard session.
          </p>
        </div>
      </div>
    );
  return <Admin />;
}

// Access (FR-04, simplified): pending/approved = active, declined/waitlisted
// = removed. Removing someone makes the Discord bot take away their
// participant role on its next sync.
const isActiveStatus = (status: string) =>
  status === "pending" || status === "approved";
const ACCESS_ACTIONS: Record<string, { label: string; confirm: string }> = {
  declined: {
    label: "Remove from event",
    confirm:
      "Remove {name} from the event? The Discord bot will remove their participant role within about 15 minutes.",
  },
  pending: {
    label: "Restore",
    confirm: "Restore {name}? They'll be able to verify on Discord again.",
  },
};
function AccessControl({
  id,
  name,
  status,
  allowed,
  onChanged,
}: {
  id: number;
  name: string;
  status: string;
  allowed: string[];
  onChanged: () => void;
}) {
  const update = useUpdateRegistrationStatus();
  const [error, setError] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const history = useGetRegistrationHistory(id, {
    query: {
      queryKey: getGetRegistrationHistoryQueryKey(id),
      enabled: showHistory,
    },
  });
  const next = allowed.find((s) => ACCESS_ACTIONS[s]);
  const change = () => {
    if (!next) return;
    const action = ACCESS_ACTIONS[next];
    if (!window.confirm(action.confirm.replace("{name}", name))) return;
    setError("");
    update.mutate(
      {
        id,
        data: {
          status: next as "pending" | "declined",
          expected_status: status,
        },
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: getGetRegistrationHistoryQueryKey(id),
          });
          onChanged();
        },
        onError: (err) => {
          const code = getApiErrorStatus(err);
          setError(
            code === 409
              ? "Someone else changed this first. The list has been refreshed."
              : code === 400
                ? "That change isn't allowed."
                : "Access couldn't be changed. Try again.",
          );
          onChanged();
        },
      },
    );
  };
  const active = isActiveStatus(status);
  return (
    <div className="space-y-1">
      <span
        className={active ? "text-[#e7e5df]" : "text-[#7d848e]"}
        data-testid={`text-access-${id}`}
      >
        {active ? "Active" : "Removed"}
      </span>
      {next && (
        <button
          type="button"
          onClick={change}
          disabled={update.isPending}
          className="block text-xs text-[#a78bfa] underline disabled:opacity-50"
          data-testid={`button-access-${id}`}
        >
          {update.isPending ? "Saving…" : ACCESS_ACTIONS[next].label}
        </button>
      )}
      {error && <p className="text-xs text-[#a78bfa]">{error}</p>}
      <button
        type="button"
        className="text-xs text-[#7d848e] underline"
        onClick={() => setShowHistory(!showHistory)}
        data-testid={`button-history-${id}`}
      >
        {showHistory ? "hide history" : "history"}
      </button>
      {showHistory && (
        <ul
          className="text-xs text-[#7d848e]"
          data-testid={`list-history-${id}`}
        >
          {history.isLoading && <li>Loading…</li>}
          {history.data?.changes.length === 0 && <li>No changes yet.</li>}
          {history.data?.changes.map((c, i) => (
            <li key={i}>
              {isActiveStatus(c.to_status) ? "Restored" : "Removed"} by{" "}
              {c.changed_by_email}, {new Date(c.changed_at).toLocaleString()}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
const DISCORD_LABELS: Record<string, string> = {
  verified: "Verified",
  not_verified: "Not verified yet",
  removed: "Role removed",
};
function DiscordCell({
  username,
  status,
  verifiedAt,
}: {
  username: string | null | undefined;
  status: string;
  verifiedAt: string | null | undefined;
}) {
  return (
    <div>
      <span className="text-[#9ca3af]">{username || "—"}</span>
      {status !== "unknown" && (
        <span
          className={`block text-xs ${status === "verified" ? "text-[#a78bfa]" : "text-[#7d848e]"}`}
          title={
            verifiedAt
              ? `Verified ${new Date(verifiedAt).toLocaleString()}`
              : undefined
          }
        >
          {DISCORD_LABELS[status] ?? status}
          {status === "verified" && verifiedAt
            ? ` · ${new Date(verifiedAt).toLocaleDateString()}`
            : ""}
        </span>
      )}
    </div>
  );
}
function AttendanceCorrectionControl({ registration, onChanged }: {
  registration: AdminRegistration;
  onChanged: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [expectedVersion, setExpectedVersion] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const historyKey = getGetAttendanceCorrectionsQueryKey(registration.id);
  const history = useGetAttendanceCorrections(registration.id, { query: { queryKey: historyKey, enabled: showHistory } });
  const undo = useUndoCheckIn({ mutation: {
    onSuccess: () => { setOpen(false); setReason(""); setError(""); setExpectedVersion(null); },
    onError: (err) => {
      const stale = getApiErrorStatus(err) === 409;
      setError(stale ? "Attendance changed. Review the refreshed record and reopen the correction form."
        : "Correction could not be confirmed. Review the refreshed attendance before retrying.");
      if (stale) { setOpen(false); setExpectedVersion(null); }
    },
    onSettled: async () => { await Promise.all([onChanged(), queryClient.invalidateQueries({ queryKey: historyKey })]); },
  } });
  return (
    <div className="min-w-0 space-y-2 text-xs">
      {registration.checked_in_at && !open && <button type="button" className="underline text-[#a78bfa]"
        data-testid={`button-undo-check-in-${registration.id}`} disabled={undo.isPending}
        onClick={() => { setExpectedVersion(registration.attendance_version ?? 0); setError(""); setOpen(true); }}>
        Reverse check-in
      </button>}
      {open && registration.checked_in_at && <form noValidate onSubmit={e => {
        e.preventDefault();
        if (!reason.trim() || reason.trim().length > 1000) {
          setError("Enter a correction reason (1–1000 characters).");
          const field = e.currentTarget.elements.namedItem("reason"); if (field instanceof HTMLElement) field.focus();
          return;
        }
        if (expectedVersion === null || !window.confirm(`Reverse check-in for ${registration.name}?\n\nOriginal arrival: ${new Date(registration.checked_in_at!).toLocaleString()}\nReason: ${reason.trim()}\n\nThe correction will be recorded.`)) return;
        setError("");
        undo.mutate({ id: registration.id, data: { reason: reason.trim(), expected_attendance_version: expectedVersion } });
      }}>
        <fieldset disabled={undo.isPending} className="min-w-0 space-y-2">
          <label className="block" htmlFor={`correction-reason-${registration.id}`}>Reason *</label>
          <textarea id={`correction-reason-${registration.id}`} name="reason" value={reason}
            onChange={e => setReason(e.target.value)} maxLength={1000} rows={3}
            className="field w-full min-w-0 !min-h-[80px] !text-xs"
            aria-invalid={Boolean(error) || undefined} aria-describedby={error ? `correction-error-${registration.id}` : undefined}
            data-testid={`input-correction-reason-${registration.id}`} />
          <button type="submit" className="block underline text-[#ff9985]" data-testid={`button-save-correction-${registration.id}`}>
            {undo.isPending ? "Saving…" : "Save reversal"}
          </button>
          <button type="button" className="underline text-[#9ca3af]" data-testid={`button-cancel-correction-${registration.id}`}
            onClick={() => { setOpen(false); setReason(""); setError(""); }}>Cancel</button>
        </fieldset>
      </form>}
      {error && <p id={`correction-error-${registration.id}`} role="alert" className="text-[#ff9985]">{error}</p>}
      <button type="button" className="block underline text-[#9ca3af]" data-testid={`button-correction-history-${registration.id}`}
        onClick={() => setShowHistory(!showHistory)}>{showHistory ? "Hide corrections" : "Correction history"}</button>
      {showHistory && <div className="space-y-2" data-testid={`correction-history-${registration.id}`}>
        {history.isLoading ? <p>Loading corrections…</p> : history.isError ? <p role="alert" className="text-[#ff9985]">History could not be loaded. <button className="underline" onClick={() => void history.refetch()}>Retry</button></p>
          : !history.data?.corrections.length ? <p>No attendance corrections.</p>
          : history.data.corrections.map(c => <div key={c.id} className="border-l border-[#434b58] pl-2 text-[#b9bec6]">
            <p>{c.reason}</p><p>By {c.corrected_by_email}</p>
            <time dateTime={c.corrected_at}>{new Date(c.corrected_at).toLocaleString()}</time>
            <p>Original arrival: {new Date(c.original_checked_in_at).toLocaleString()}</p>
          </div>)}
      </div>}
    </div>
  );
}

function CheckInControl({ registration, onChanged }: {
  registration: AdminRegistration;
  onChanged: () => Promise<unknown>;
}) {
  const [error, setError] = useState("");
  const checkIn = useCheckInRegistration({ mutation: {
    onSuccess: async () => { await onChanged(); },
    onError: async (err) => {
      const status = getApiErrorStatus(err);
      setError(status === 409
        ? "Attendance or access changed. Review the refreshed record before trying again."
        : status === 401 || status === 403
          ? "Your organizer session has ended. Sign in again."
          : "Check-in could not be confirmed. Review the refreshed attendance before trying again.");
      await onChanged();
    },
  } });
  if (registration.checked_in_at) return (
    <div className="space-y-1 text-xs text-[#b8e5c0]" role="status" data-testid={`status-check-in-${registration.id}`}>
      <span className="flex items-center gap-1"><Check size={14} /> Checked in</span>
      <time dateTime={registration.checked_in_at} className="block text-[#9ca3af]">
        {new Date(registration.checked_in_at).toLocaleString()}
      </time>
    </div>
  );
  if (!isActiveStatus(registration.status)) return (
    <span className="text-xs text-[#9ca3af]" data-testid={`status-check-in-${registration.id}`}>
      Removed · can't check in
    </span>
  );
  return (
    <div className="min-w-0 space-y-1">
      <span className="block text-xs text-[#9ca3af]">Not checked in</span>
      <button type="button" disabled={checkIn.isPending}
        className="inline-flex min-h-[34px] items-center gap-2 rounded-md border border-[#38573f] px-3 py-1.5 text-xs font-semibold text-[#b8e5c0] disabled:opacity-50"
        data-testid={`button-check-in-${registration.id}`}
        onClick={() => {
          if (!window.confirm(`Check in ${registration.name}?\n\nThis records their arrival at BuilderWars.`)) return;
          setError("");
          checkIn.mutate({ id: registration.id });
        }}>
        {checkIn.isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
        {checkIn.isPending ? "Saving…" : "Check in"}
      </button>
      {error && <p role="alert" className="text-xs text-[#ff9985]">{error}</p>}
    </div>
  );
}

function ResendConfirmationButton({
  id,
  onSent,
}: {
  id: number;
  onSent: () => void;
}) {
  const resend = useResendConfirmation();
  const [failed, setFailed] = useState(false);
  return (
    <span className="block text-xs text-[#a78bfa]">
      {failed ? "email failed again" : "email not sent"} ·{" "}
      <button
        type="button"
        className="underline disabled:opacity-50"
        disabled={resend.isPending}
        onClick={() => {
          setFailed(false);
          resend.mutate(
            { id },
            { onSuccess: onSent, onError: () => setFailed(true) },
          );
        }}
        data-testid={`button-resend-${id}`}
      >
        {resend.isPending ? "sending…" : "resend"}
      </button>
    </span>
  );
}
// The Discord bot can't accept verification codes yet (#7), so the dashboard
// doesn't offer to send them. Turn this on once /verify checks codes.
const VERIFICATION_CODES_ENABLED = false;

// FR-05: send (or re-send) the single-use Discord verification code. A new
// code replaces any earlier unused one, so this is also the retry for a
// failed email.
function VerificationCodeControl({
  id,
  status,
  onSent,
}: {
  id: number;
  status: AdminRegistration["verification_code_status"];
  onSent: () => void;
}) {
  const send = useSendVerificationCode();
  const [emailFailed, setEmailFailed] = useState(false);
  const label =
    emailFailed || status === "email_failed"
      ? "code email failed"
      : status === "sent"
        ? "code sent"
        : status === "used"
          ? "code used"
          : status === "expired"
            ? "code expired"
            : "no code sent";
  const action =
    status === "none" || status === undefined ? "send code" : "send new code";
  return (
    <span className="block text-xs text-[#a78bfa]">
      {label} ·{" "}
      <button
        type="button"
        className="underline disabled:opacity-50"
        disabled={send.isPending}
        onClick={() => {
          setEmailFailed(false);
          send.mutate(
            { id },
            {
              onSuccess: (data) => {
                setEmailFailed(!data.email_sent);
                onSent();
              },
              onError: () => setEmailFailed(true),
            },
          );
        }}
        data-testid={`button-send-code-${id}`}
      >
        {send.isPending ? "sending…" : action}
      </button>
    </span>
  );
}
type EditForm = {
  name: string;
  email: string;
  school: string;
  class_standing: string;
  experience_level: string;
  discord_username: string;
  team_status: string;
  team_name: string;
};
function EditRegistrationButton({
  registration,
  onSaved,
}: {
  registration: AdminRegistration;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<EditForm | null>(null);
  const [error, setError] = useState("");
  const update = useUpdateRegistration();
  const start = () => {
    setForm({
      name: registration.name,
      email: registration.email,
      school: registration.school,
      class_standing: registration.class_standing,
      experience_level: registration.experience_level,
      discord_username: registration.discord_username ?? "",
      team_status: registration.team_status ?? "",
      team_name: registration.team_name ?? "",
    });
    setError("");
    setOpen(true);
  };
  const close = () => {
    if (!update.isPending) setOpen(false);
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const change = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    form && setForm({ ...form, [e.target.name]: e.target.value });
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setError("");
    const data: RegistrationUpdateInput = {
      name: form.name,
      email: form.email,
      school: form.school,
      class_standing:
        form.class_standing as RegistrationUpdateInput["class_standing"],
      experience_level:
        form.experience_level as RegistrationUpdateInput["experience_level"],
      discord_username: form.discord_username.trim() || null,
      team_status: (form.team_status ||
        null) as RegistrationUpdateInput["team_status"],
      team_name:
        form.team_status === "has_team" ? form.team_name.trim() || null : null,
    };
    update.mutate(
      { id: registration.id, data },
      {
        onSuccess: () => {
          setOpen(false);
          onSaved();
        },
        onError: (err) => {
          const code = getApiErrorStatus(err);
          const message = (err as { data?: { error?: string } })?.data?.error;
          setError(
            code === 409
              ? "Another registration already uses this email."
              : code === 400 && message
                ? message
                : code === 404
                  ? "This registration no longer exists. Close and refresh."
                  : "The changes couldn't be saved. Try again.",
          );
        },
      },
    );
  };
  const verified = registration.discord_status === "verified";
  return (
    <>
      <button
        type="button"
        onClick={start}
        className="inline-flex min-h-[34px] items-center gap-2 rounded-md border border-[#3a3350] px-3 py-1.5 text-xs font-semibold text-[#c4b5fd] transition hover:border-[#a78bfa] hover:bg-[#221d33]"
        data-testid={`button-edit-registration-${registration.id}`}
      >
        <PencilLine size={14} />
        <span>Edit</span>
      </button>
      {open && form && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 sm:items-center"
          onMouseDown={(e) => e.target === e.currentTarget && close()}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby={`edit-title-${registration.id}`}
            onSubmit={save}
            className="panel w-full max-w-2xl p-6 sm:p-8"
            data-testid={`dialog-edit-registration-${registration.id}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Edit registration</p>
                <h2
                  id={`edit-title-${registration.id}`}
                  className="display mt-2 text-2xl text-[#f7f4ed]"
                >
                  {registration.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="text-[#7d848e] hover:text-[#f7f4ed]"
              >
                <X size={20} />
              </button>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="eyebrow !text-[10px]">Full name</span>
                <input
                  name="name"
                  value={form.name}
                  onChange={change}
                  className="field"
                  required
                  data-testid="input-edit-name"
                />
              </label>
              <label>
                <span className="eyebrow !text-[10px]">Email (.edu)</span>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={change}
                  className="field"
                  required
                  data-testid="input-edit-email"
                />
              </label>
              <label>
                <span className="eyebrow !text-[10px]">School</span>
                <input
                  name="school"
                  value={form.school}
                  onChange={change}
                  className="field"
                  required
                  data-testid="input-edit-school"
                />
              </label>
              <label>
                <span className="eyebrow !text-[10px]">Class standing</span>
                <select
                  name="class_standing"
                  value={form.class_standing}
                  onChange={change}
                  className="field"
                  data-testid="select-edit-class-standing"
                >
                  <option value="freshman">Freshman</option>
                  <option value="sophomore">Sophomore</option>
                  <option value="junior">Junior</option>
                  <option value="senior">Senior</option>
                  <option value="graduate">Graduate Student</option>
                </select>
              </label>
              <label>
                <span className="eyebrow !text-[10px]">Experience level</span>
                <select
                  name="experience_level"
                  value={form.experience_level}
                  onChange={change}
                  className="field"
                  data-testid="select-edit-experience"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                  <option value="professional">Professional</option>
                </select>
              </label>
              <label>
                <span className="eyebrow !text-[10px]">Discord username</span>
                <input
                  name="discord_username"
                  value={form.discord_username}
                  onChange={change}
                  autoCapitalize="none"
                  spellCheck={false}
                  className="field font-mono"
                  data-testid="input-edit-discord"
                />
                <span className="mt-1 block text-[11px] leading-4 text-[#7d848e]">
                  Their username, not display name. In Discord, /admin
                  verification-queue shows the username from their failed
                  /verify.
                </span>
              </label>
              <label>
                <span className="eyebrow !text-[10px]">Team</span>
                <select
                  name="team_status"
                  value={form.team_status}
                  onChange={change}
                  className="field"
                  data-testid="select-edit-team-status"
                >
                  <option value="">Not given</option>
                  <option value="has_team">Has a team</option>
                  <option value="looking">Looking for a team</option>
                  <option value="solo">Solo</option>
                </select>
              </label>
              {form.team_status === "has_team" && (
                <label className="sm:col-span-2">
                  <span className="eyebrow !text-[10px]">Team name</span>
                  <input
                    name="team_name"
                    value={form.team_name}
                    onChange={change}
                    className="field"
                    data-testid="input-edit-team-name"
                  />
                </label>
              )}
            </div>
            {verified && (
              <p className="mt-5 text-xs leading-5 text-[#7d848e]">
                This person is already verified on Discord. Changing their email
                or Discord username here doesn't change that link; use /admin
                unlink and /admin link in Discord for that.
              </p>
            )}
            {error && (
              <p
                className="mt-5 text-sm text-[#ff9f85]"
                data-testid="status-edit-error"
              >
                {error}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={close}
                className="btn btn-ghost !min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={update.isPending}
                className="btn btn-primary !min-h-[40px]"
                data-testid="button-save-registration"
              >
                {update.isPending ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Saving
                  </>
                ) : (
                  "Save changes"
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
function DeleteRegistrationButton({
  id,
  name,
  onDeleted,
}: {
  id: number;
  name: string;
  onDeleted: () => void;
}) {
  const [hint, setHint] = useState(false);
  const [error, setError] = useState("");
  const remove = useDeleteRegistration({
    mutation: {
      onSuccess: () => {
        setHint(false);
        setError("");
        onDeleted();
      },
      onError: () => setError("Delete failed. Please try again."),
    },
  });
  const handleClick = () => {
    if (!remove.isPending) {
      setHint(true);
      window.setTimeout(() => setHint(false), 2000);
    }
  };
  const handleDoubleClick = () => {
    if (!remove.isPending) {
      setHint(false);
      remove.mutate({ id });
    }
  };
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        disabled={remove.isPending}
        title={`Double-click to permanently delete ${name}`}
        aria-label={`Double-click to permanently delete ${name}`}
        className="inline-flex min-h-[34px] items-center gap-2 rounded-md border border-[#7d3b2c] px-3 py-1.5 text-xs font-semibold text-[#ff9f85] transition hover:border-[#ff7557] hover:bg-[#3a201c] disabled:cursor-wait disabled:opacity-60"
        data-testid={`button-delete-registration-${id}`}
      >
        {remove.isPending ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <Trash2 size={14} />
        )}
        <span>{remove.isPending ? "Deleting…" : "Delete"}</span>
      </button>
      {hint && !remove.isPending && (
        <span className="text-[10px] uppercase tracking-wide text-[#a78bfa]">
          Double-click to confirm
        </span>
      )}
      {error && <span className="text-[10px] text-[#ff9f85]">{error}</span>}
    </div>
  );
}

const TEAM_LABELS: Record<string, string> = {
  has_team: "Has a team",
  looking: "Looking",
  solo: "Solo",
};
// FR-16: Available CSV export fields.
const CSV_EXPORT_FIELDS = [
  "id",
  "name",
  "email",
  "school",
  "class_standing",
  "experience_level",
  "discord_username",
  "team_status",
  "team_name",
  "discord_team",
  "status",
  "discord_status",
  "discord_verified_at",
  "source",
  "confirmation_email_sent_at",
  "checked_in_at",
  "created_at",
];
function Admin() {
  const { isLoading, isAuthenticated, logout } = useAuth();
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");
  const [team, setTeam] = useState("");
  const [classStanding, setClassStanding] = useState("");
  const [discordFilter, setDiscordFilter] = useState("");
  const [checkInFilter, setCheckInFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const [exportFields, setExportFields] =
    useState<string[]>([...CSV_EXPORT_FIELDS]);
    // FR-16: Apply dashboard filters to CSV exports.
  const exportParams = new URLSearchParams();

  if (search.trim()) exportParams.set("search", search);
  if (level) exportParams.set("experience_level", level);
  if (team) exportParams.set("team_status", team);
  if (classStanding) exportParams.set("class_standing", classStanding);
  if (discordFilter) exportParams.set("discord", discordFilter);
  if (checkInFilter) exportParams.set("check_in", checkInFilter);
  exportParams.set("fields", exportFields.join(","));
  const exportUrl = `/api/admin/export?${exportParams.toString()}`;
  const params = useMemo(
    () => ({
      search: search || undefined,
      experience_level: level || undefined,
      team_status: team || undefined,
      class_standing: (classStanding || undefined) as
        | ListRegistrationsClassStanding
        | undefined,
      discord: (discordFilter || undefined) as
        | ListRegistrationsDiscord
        | undefined,
      check_in: (checkInFilter || undefined) as
        | ListRegistrationsCheckIn
        | undefined,
      limit: 50,
      offset,
    }),
    [search, level, team, classStanding, discordFilter, checkInFilter, offset],
  );
  const stats = useGetAdminStats({
    query: { queryKey: getGetAdminStatsQueryKey() },
  });
  // Show "—" rather than stale numbers if refreshing the stats fails.
  const statsData = stats.isError ? undefined : stats.data;
  const rows = useListRegistrations(params, {
    query: {
      queryKey: getListRegistrationsQueryKey(params),
      enabled: isAuthenticated,
    },
  });
  const refreshAdminData = () => Promise.all([
    queryClient.invalidateQueries({
      queryKey: getListRegistrationsQueryKey(),
    }),
    queryClient.invalidateQueries({
      queryKey: getGetAdminStatsQueryKey(),
    }),
  ]);
  if (isLoading)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111418] text-[#a78bfa]">
        <Loader2 className="animate-spin" />
      </div>
    );
  if (!isAuthenticated)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111418] p-5">
        <div className="panel max-w-md p-10 text-center">
          <img
            src={logoSubmark}
            alt="BuilderWars"
            className="mx-auto h-14 w-14"
          />
          <h1 className="display mt-6 text-3xl text-[#f7f4ed]">Admin Access</h1>
          <p className="mt-3 text-sm leading-6 text-[#9ca3af]">
            Log in to see registrations and event signals.
          </p>
          <button
            onClick={() => {
              window.location.href = "/api/login?returnTo=%2Fadmin";
            }}
            className="btn btn-primary mt-7 w-full"
            data-testid="button-admin-login"
          >
            Log In
          </button>
        </div>
      </div>
    );
  return (
    <div className="min-h-screen bg-[#111418] text-[#f7f4ed]">
      <header className="border-b border-[#292e36] px-5 py-5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-3 font-bold tracking-[.12em] text-[#a78bfa]">
            <img src={logoSubmark} alt="BuilderWars" className="h-7 w-7" />
            ADMIN DASHBOARD
          </span>
          <button
            onClick={logout}
            className="btn btn-ghost !min-h-[38px]"
            data-testid="button-admin-logout"
          >
            Log Out
          </button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl p-5 py-10">
        <div className="mb-6">
          <a href="/api/admin/summary" className="btn btn-ghost" data-testid="button-event-summary">
            Event and Sponsor Summary
          </a>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Total registrations", statsData?.total ?? "—"],
            ["Verified on Discord", statsData?.discord_verified ?? "—"],
            ["Checked in", statsData?.checked_in ?? "—"],
            [
              "Looking for a team",
              statsData?.looking_for_team ?? "—",
            ],
          ].map(([l, v], i) => (
            <div className="panel p-5" key={l as string}>
              <p className="eyebrow">{l as string}</p>
              <strong
                className="mt-3 block font-mono text-4xl text-[#a78bfa]"
                data-testid={`text-admin-stat-${i}`}
              >
                {v as string}
              </strong>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row">
          <div className="flex min-w-0 flex-1 flex-wrap gap-3">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setOffset(0);
              }}
              placeholder="Search registrations"
              className="field max-w-[260px]"
              data-testid="input-admin-search"
            />
            <select
              value={level}
              onChange={(e) => {
                setLevel(e.target.value);
                setOffset(0);
              }}
              className="field max-w-[160px]"
              data-testid="select-admin-level"
            >
              <option value="">All levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="professional">Professional</option>
            </select>
            <select
              value={team}
              onChange={(e) => {
                setTeam(e.target.value);
                setOffset(0);
              }}
              className="field max-w-[160px]"
              data-testid="select-admin-team"
            >
              <option value="">All team statuses</option>
              <option value="has_team">Has a team</option>
              <option value="looking">Looking for a team</option>
              <option value="solo">Solo</option>
            </select>
            <select
              value={classStanding}
              onChange={(e) => {
                setClassStanding(e.target.value);
                setOffset(0);
              }}
              className="field max-w-[160px]"
              data-testid="select-admin-class"
            >
              <option value="">All classes</option>
              <option value="freshman">Freshman</option>
              <option value="sophomore">Sophomore</option>
              <option value="junior">Junior</option>
              <option value="senior">Senior</option>
              <option value="graduate">Graduate</option>
            </select>
            <select
              value={discordFilter}
              onChange={(e) => {
                setDiscordFilter(e.target.value);
                setOffset(0);
              }}
              className="field max-w-[160px]"
              data-testid="select-admin-discord"
            >
              <option value="">Verified or not</option>
              <option value="verified">Verified on Discord</option>
              <option value="not_verified">Not verified</option>
            </select>
            <select
              value={checkInFilter}
              onChange={(e) => {
                setCheckInFilter(e.target.value);
                setOffset(0);
              }}
              className="field max-w-[160px]"
              data-testid="select-admin-check-in"
            >
              <option value="">Checked in or not</option>
              <option value="checked_in">Checked in</option>
              <option value="not_checked_in">Not checked in</option>
            </select>
          </div>
          <div className="flex flex-col gap-3">
  <details className="panel p-3">
    <summary className="cursor-pointer text-sm font-semibold">
      Select CSV columns
    </summary>

    <div className="mt-3 grid gap-2">
      {CSV_EXPORT_FIELDS.map((field) => (
        <label
          key={field}
          className="flex items-center gap-2 text-sm"
        >
          <input
            type="checkbox"
            checked={exportFields.includes(field)}
            onChange={(e) =>
              setExportFields((previous) =>
                e.target.checked
                  ? [...previous, field]
                  : previous.filter((f) => f !== field)
              )
            }
          />
          {field.replace(/_/g, " ")}
        </label>
      ))}
    </div>
  </details>

  <a
    href={exportFields.length ? exportUrl : undefined}
    aria-disabled={exportFields.length === 0}
    className={`btn btn-primary ${
      exportFields.length === 0
        ? "pointer-events-none opacity-50"
        : ""
    }`}
    data-testid="link-export-csv"
  >
    <Download size={16} />
    Download CSV
  </a>
</div>
        </div>
        <div className="panel mt-5">
          <table role="table" className="admin-registrations w-full text-left text-sm">
            <thead role="rowgroup" className="border-b border-[#2a3039] text-xs uppercase tracking-wider text-[#7d848e]">
              <tr role="row">
                {[
                  "Name",
                  "Email",
                  "School",
                  "Class",
                  "Experience",
                  "Discord",
                  "Team",
                  "Access",
                  "Registered",
                  "Actions",
                ].map((x) => (
                  <th role="columnheader" scope="col" className="p-2" key={x}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.isLoading ? (
                <tr role="row">
                  <td role="cell" colSpan={10} className="p-10 text-center text-[#9ca3af]">
                    <Loader2 className="mx-auto animate-spin text-[#a78bfa]" />
                  </td>
                </tr>
              ) : rows.isError ? (
                // Show an error instead of stale rows if loading fails (FR-03).
                <tr role="row">
                  <td
                    role="cell"
                    colSpan={10}
                    className="p-10 text-center text-[#a78bfa]"
                    data-testid="status-admin-load-error"
                  >
                    {getApiErrorStatus(rows.error) === 401 ||
                    getApiErrorStatus(rows.error) === 403
                      ? "Your session has ended or you don't have admin access. Log in again."
                      : "Registrations couldn't be loaded."}{" "}
                    <button
                      type="button"
                      className="underline"
                      onClick={() => void rows.refetch()}
                    >
                      Try again
                    </button>
                  </td>
                </tr>
              ) : (
                rows.data?.registrations?.map((r) => (
                  <tr role="row" className="admin-registration-row border-b border-[#242a31]" key={r.id}>
                    <td role="cell" data-label="Name" className="p-2 font-medium">{r.name}</td>
                    <td role="cell" data-label="Email" className="p-2 text-[#9ca3af]">{r.email}</td>
                    <td role="cell" data-label="School" className="p-2 text-[#9ca3af]">{r.school}</td>
                    <td role="cell" data-label="Class" className="p-2 capitalize text-[#9ca3af]">
                      {r.class_standing}
                    </td>
                    <td role="cell" data-label="Experience" className="p-2 capitalize text-[#a78bfa]">
                      {r.experience_level}
                    </td>
                    <td role="cell" data-label="Discord" className="p-2">
                      <DiscordCell
                        username={r.discord_username}
                        status={r.discord_status}
                        verifiedAt={r.discord_verified_at}
                      />
                    </td>
                    <td role="cell" data-label="Team" className="p-2 text-[#9ca3af]">
                      {r.discord_team ? (
                        // Their actual team from the Discord bot's /team.
                        <div data-testid={`text-discord-team-${r.id}`}>
                          <span className="text-[#e7e5df]">
                            {r.discord_team.name}
                          </span>
                          <span className="block text-xs text-[#a78bfa]">
                            On Discord · {r.discord_team.member_count}{" "}
                            {r.discord_team.member_count === 1
                              ? "member"
                              : "members"}
                          </span>
                          {r.team_status && r.team_status !== "has_team" && (
                            <span className="block text-xs text-[#7d848e]">
                              Registered as{" "}
                              {(
                                TEAM_LABELS[r.team_status] ?? r.team_status
                              ).toLowerCase()}
                            </span>
                          )}
                        </div>
                      ) : (
                        <>
                          {r.team_status
                            ? (TEAM_LABELS[r.team_status] ?? r.team_status)
                            : "—"}
                          {r.team_name ? ` · ${r.team_name}` : ""}
                        </>
                      )}
                    </td>
                    <td role="cell" data-label="Access" className="p-2">
                      <AccessControl
                        id={r.id}
                        name={r.name}
                        status={r.status}
                        allowed={r.allowed_statuses}
                        onChanged={refreshAdminData}
                      />
                      {r.source === "waitlist" && (
                        <span className="block text-xs text-[#7d848e]">
                          {r.discord_username
                            ? "from waitlist"
                            : "waitlist · not completed"}
                        </span>
                      )}
                      {(r.source !== "waitlist" || r.discord_username) &&
                        !r.confirmation_email_sent_at && (
                          <ResendConfirmationButton
                            id={r.id}
                            onSent={refreshAdminData}
                          />
                        )}
                      {VERIFICATION_CODES_ENABLED &&
                        (r.status === "pending" || r.status === "approved") && (
                        <VerificationCodeControl
                          id={r.id}
                          status={r.verification_code_status}
                          onSent={refreshAdminData}
                        />
                      )}
                    </td>
                    <td role="cell" data-label="Registered" className="p-2 text-[#9ca3af]">
                      {new Date(r.created_at).toLocaleDateString()}
                    </td>
                    <td role="cell" data-label="Actions" className="p-2">
                      <div className="flex flex-col items-start gap-2">
                        <CheckInControl registration={r} onChanged={refreshAdminData} />
                        <AttendanceCorrectionControl registration={r} onChanged={refreshAdminData} />
                        <EditRegistrationButton
                          registration={r}
                          onSaved={refreshAdminData}
                        />
                        <DeleteRegistrationButton
                          id={r.id}
                          name={r.name}
                          onDeleted={refreshAdminData}
                        />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          {!rows.isLoading &&
            !rows.isError &&
            !rows.data?.registrations?.length && (
              <p className="p-10 text-center text-[#9ca3af]">
                No registrations match these filters.
              </p>
            )}
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button
            className="btn btn-ghost !min-h-[38px] disabled:opacity-40"
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - 50))}
          >
            Previous
          </button>
          <button
            className="btn btn-ghost !min-h-[38px] disabled:opacity-40"
            disabled={!rows.data || rows.data.registrations.length < 50}
            onClick={() => setOffset(offset + 50)}
          >
            Next
          </button>
        </div>
        <OrganizerEventContent />
        <OrganizerFeedback />
      </main>
    </div>
  );
}
function Router() {
  return (
    <Switch>
      <Route path="/admin" component={AdminGate} />
      <Route path="/feedback" component={FeedbackPage} />
      <Route path="/" component={Home} />
      <Route component={NotFound} />
    </Switch>
  );
}
export default function App() {
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <Router />
    </QueryClientProvider>
  );
}
