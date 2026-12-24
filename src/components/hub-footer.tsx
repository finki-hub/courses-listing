import {
  CalendarClock,
  CalendarDays,
  CreditCard,
  GraduationCap,
  MessagesSquare,
  Terminal,
  Video,
} from '@lucide/solid';
import { siDiscord, siGithub } from 'simple-icons';
import { createMemo, For } from 'solid-js';

import { hubFooter } from '@/lib/hub-footer';
import { useLanguage } from '@/lib/LanguageProvider';

const DISCORD_URL = 'https://discord.gg/finki-studenti-810997107376914444';
const GITHUB_URL = 'https://github.com/finki-hub';

const platforms = [
  { href: 'https://chat.finki-hub.com', icon: MessagesSquare, id: 'chat' },
  {
    href: 'https://dalieispitna.finki-hub.com',
    icon: CalendarClock,
    id: 'exams',
  },
  { href: 'https://payments.finki-hub.com', icon: CreditCard, id: 'payments' },
  { href: 'https://recordings.finki-hub.com', icon: Video, id: 'recordings' },
  { href: 'https://shell.finki-hub.com', icon: Terminal, id: 'shell' },
  { href: 'https://theses.finki-hub.com', icon: GraduationCap, id: 'theses' },
  {
    href: 'https://timetables.finki-hub.com',
    icon: CalendarDays,
    id: 'timetables',
  },
] as const;

const socials = [
  { href: GITHUB_URL, icon: siGithub },
  { href: DISCORD_URL, icon: siDiscord },
];

export const HubFooter = () => {
  const { language } = useLanguage();
  const copy = () => hubFooter[language()];
  const links = createMemo(() => {
    const collator = new Intl.Collator(language());
    return platforms
      .map(({ href, icon, id }) => ({
        href,
        icon,
        label: copy().platforms[id],
      }))
      .sort((a, b) => collator.compare(a.label, b.label));
  });

  return (
    <footer
      class="bg-card mt-auto border-t print:hidden"
      id="hub-footer"
    >
      <div class="text-muted-foreground container mx-auto grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-3 py-5 text-sm lg:grid-cols-[auto_1fr_auto]">
        <a
          class="text-foreground hover:text-primary focus-visible:outline-ring -ms-1 inline-flex w-fit items-center gap-1.5 rounded-sm py-1 text-base font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4"
          href="https://finki-hub.com"
        >
          <img
            alt=""
            class="size-8 object-contain"
            height="32"
            src="/logo-small.png"
            width="32"
          />
          {copy().home}
        </a>
        <div class="col-span-full row-start-2 grid gap-1 text-pretty lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:border-s lg:ps-5">
          <p>{copy().disclaimer}</p>
        </div>
        <div class="col-start-2 row-start-1 flex items-center gap-2 lg:col-start-3">
          <For each={socials}>
            {({ href, icon }) => (
              <a
                aria-label={icon.title}
                class="text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-ring rounded-lg p-2 focus-visible:outline-2 focus-visible:outline-offset-2"
                href={href}
                rel="noopener noreferrer"
                target="_blank"
              >
                <svg
                  aria-hidden="true"
                  class="size-5"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d={icon.path} />
                </svg>
              </a>
            )}
          </For>
        </div>
        <nav
          aria-label={copy().otherPlatforms}
          class="col-span-full grid gap-y-1 lg:grid-cols-subgrid lg:items-center"
        >
          <span class="font-medium">{copy().otherPlatforms}</span>
          <div class="text-foreground grid grid-cols-2 gap-x-3 gap-y-1 min-[23rem]:grid-cols-3 md:flex md:flex-wrap md:gap-x-6 lg:col-span-2 lg:ps-5">
            <For each={links()}>
              {({ href, icon: Icon, label }) => (
                <a
                  class="hover:text-primary focus-visible:outline-ring inline-flex min-h-9 items-center gap-1.5 rounded-sm py-1.5 font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                  href={href}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <Icon
                    aria-hidden="true"
                    class="text-primary size-4 shrink-0"
                  />
                  {label}
                </a>
              )}
            </For>
          </div>
        </nav>
      </div>
    </footer>
  );
};
