import {
  ActionIcon, Anchor, AppShell, Avatar, Box, Burger, Button, Combobox, Container, Divider, Drawer, Grid, Group, Loader, Menu,
  Modal, NavLink, SegmentedControl, Stack, Text, TextInput, UnstyledButton, useCombobox, VisuallyHidden,
} from '@mantine/core'
import { useDebouncedValue, useDisclosure } from '@mantine/hooks'
import {
  IconBrandFacebook, IconBrandInstagram, IconBrandTiktok, IconBrandYoutube, IconCheck, IconChevronDown, IconLogout, IconSearch,
  IconScan, IconSettings, IconTicket, IconUser, IconWorld,
} from '@tabler/icons-react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Suspense, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { catalogApi } from '../api/endpoints'
import { useAuth } from '../auth/useAuth'
import { LANGUAGE_NAMES, LANGUAGES } from '../i18n'
import type { Lang } from '../i18n'
import { useLang } from '../i18n/useLang'
import { SUPPORT_EMAIL } from '../utils/company'
import { toYmd, useFormat } from '../utils/format'
import { ImdbRating } from './bits'
import { PageLoader } from './PageState'

export function Layout() {
  const { t, i18n } = useTranslation()
  const lang = useLang()
  const { user, loading, logout } = useAuth()
  const location = useLocation()
  const [drawerOpened, drawer] = useDisclosure(false)
  const closeDrawer = drawer.close

  useEffect(() => {
    closeDrawer()
    window.scrollTo(0, 0)
  }, [location.pathname, closeDrawer])

  // a new page puts keyboard focus on the content and reads out its title, like a real page load would.
  // the ref keeps the first render (and strict mode's second run) from grabbing focus
  const shownPath = useRef(location.pathname)
  const [announcement, setAnnouncement] = useState('')
  useEffect(() => {
    if (shownPath.current === location.pathname) return
    shownPath.current = location.pathname
    document.getElementById('main')?.focus({ preventScroll: true })
    // pages set their title once their data is in, so give them a moment
    const timer = setTimeout(() => setAnnouncement(document.title), 600)
    return () => clearTimeout(timer)
  }, [location.pathname])

  const links = [
    { to: '/', label: t('nav.home'), show: true },
    { to: '/cinemas', label: t('nav.cinemas'), show: true },
    { to: '/tickets', label: t('nav.tickets'), show: !!user },
    { to: '/admin', label: t('nav.admin'), show: user?.role === 'ADMIN' },
    // door staff get the check up front. admins have it in the avatar menu, their bar is full enough
    { to: '/staff', label: t('nav.check'), show: user?.role === 'STAFF' },
  ].filter((l) => l.show)

  const canCheck = user?.role === 'STAFF' || user?.role === 'ADMIN'

  const isActive = (to: string) => (to === '/' ? location.pathname === '/' : location.pathname.startsWith(to))

  return (
    <AppShell header={{ height: 64 }}>
      {/* first Tab stop: straight past the header to the page */}
      <a href="#main" className="skip-link" onClick={(e) => {
        e.preventDefault()
        document.getElementById('main')?.focus()
      }}>
        {t('nav.skip')}
      </a>
      <VisuallyHidden role="status" aria-live="polite">{announcement}</VisuallyHidden>
      <AppShell.Header className="site-header">
        <Container size="xl" h="100%">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Group gap={36} wrap="nowrap" h="100%" className="header-left">
              <Burger opened={drawerOpened} onClick={drawer.toggle} hiddenFrom="sm" size="sm" aria-label={t('nav.menu')} />
              <Anchor component={Link} to="/" underline="never" c="dark.0" aria-label={t('brand')}>
                <Group gap={9} wrap="nowrap">
                  <BrandMark />
                  <Text fw={800} fz={21} lts="-0.02em">{t('brand')}</Text>
                </Group>
              </Anchor>
              <Group gap={28} visibleFrom="sm" h="100%">
                {links.map((l) => (
                  <Anchor key={l.to} component={Link} to={l.to} underline="never" fw={600} fz={15} h="100%"
                    c={isActive(l.to) ? 'dark.0' : 'dark.2'}
                    style={{
                      display: 'flex', alignItems: 'center',
                      boxShadow: isActive(l.to) ? 'inset 0 -2px 0 var(--mantine-color-red-6)' : undefined,
                    }}>
                    {l.label}
                  </Anchor>
                ))}
              </Group>
            </Group>

            <Group gap="sm" wrap="nowrap">
              {/* on every page, home too: the filter search there only narrows that day, this one finds any film */}
              <HeaderSearch />
              <MobileSearch />
              {/* phones switch language in the burger menu, the header has no room for it */}
              <Box visibleFrom="sm"><LanguageMenu fixed /></Box>
              {/* a saved login is being checked: hold the avatar's place, not Log in / Sign up that would flip a moment later */}
              {loading ? <Box w={56} h={34} aria-hidden="true" /> : user ? (
                <Menu position="bottom-end" width={230} floatingStrategy="fixed">
                  <Menu.Target>
                    <UnstyledButton aria-label={user.fullName}>
                      <Group gap={8} wrap="nowrap">
                        <Avatar size={34} color="dark.4" variant="filled" radius="xl">{initials(user.fullName)}</Avatar>
                        <IconChevronDown size={14} color="var(--mantine-color-dark-2)" />
                      </Group>
                    </UnstyledButton>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Box px="sm" py={8}>
                      <Text fw={650} size="sm" truncate>{user.fullName}</Text>
                      <Text c="dark.1" size="xs" truncate>{user.email}</Text>
                    </Box>
                    <Menu.Divider />
                    <Menu.Item component={Link} to="/tickets" leftSection={<IconTicket size={16} />}>{t('nav.tickets')}</Menu.Item>
                    <Menu.Item component={Link} to="/profile" leftSection={<IconUser size={16} />}>{t('nav.profile')}</Menu.Item>
                    {canCheck && (
                      <Menu.Item component={Link} to="/staff" leftSection={<IconScan size={16} />}>{t('nav.check')}</Menu.Item>
                    )}
                    {user.role === 'ADMIN' && (
                      <Menu.Item component={Link} to="/admin" leftSection={<IconSettings size={16} />}>{t('nav.admin')}</Menu.Item>
                    )}
                    <Menu.Divider />
                    <Menu.Item leftSection={<IconLogout size={16} />} onClick={logout}>{t('nav.logout')}</Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              ) : (
                <Group gap={8} wrap="nowrap">
                  <Button component={Link} to="/login" state={{ from: location.pathname + location.search }}
                    variant="subtle" color="gray" c="dark.0">
                    {t('nav.login')}
                  </Button>
                  <Button component={Link} to="/register" visibleFrom="sm">{t('nav.register')}</Button>
                </Group>
              )}
            </Group>
          </Group>
        </Container>
      </AppShell.Header>

      <Drawer opened={drawerOpened} onClose={drawer.close} size="xs" title={t('brand')} hiddenFrom="sm">
        <Stack gap={4}>
          {links.map((l) => (
            <NavLink key={l.to} component={Link} to={l.to} label={l.label} active={isActive(l.to)} />
          ))}
          {canCheck && <NavLink component={Link} to="/staff" label={t('nav.check')} active={isActive('/staff')} />}
          <Divider my="sm" />
          {user ? (
            <NavLink label={t('nav.logout')} leftSection={<IconLogout size={16} />} onClick={logout} />
          ) : (
            <>
              <NavLink component={Link} to="/login" label={t('nav.login')} />
              <NavLink component={Link} to="/register" label={t('nav.register')} />
            </>
          )}
          <Divider my="sm" />
          <SegmentedControl fullWidth value={lang} onChange={(l) => i18n.changeLanguage(l as Lang)}
            aria-label={t('profile.language')}
            data={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))} />
        </Stack>
      </Drawer>

      <AppShell.Main id="main" tabIndex={-1} style={{ display: 'flex', flexDirection: 'column' }}>
        {/* the page itself is at least a screen tall, so while it loads the footer waits below the fold instead
            of showing up mid-screen and getting shoved down a moment later (that was most of the layout shift) */}
        <Container size="xl" pt="xl" pb={24} w="100%"
          style={{ flex: 1, minHeight: 'calc(100dvh - var(--app-shell-header-offset, 0px))' }}>
          {/* pages that load on demand show the spinner here, under the header, the first time */}
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </Container>
        <Footer />
      </AppShell.Main>
      <CookieNotice />
    </AppShell>
  )
}

// below md the header has no room for the field, so a search icon opens the same search in a modal
function MobileSearch() {
  const { t } = useTranslation()
  const [opened, modal] = useDisclosure(false)
  return (
    <>
      <ActionIcon variant="subtle" color="gray" size="lg" radius="xl" hiddenFrom="md" aria-label={t('nav.search')}
        onClick={modal.open}>
        <IconSearch size={18} />
      </ActionIcon>
      <Modal opened={opened} onClose={modal.close} title={t('nav.search')} centered={false} yOffset={80}>
        <HeaderSearch wide onDone={modal.close} />
      </Modal>
    </>
  )
}

// results show up while you type: every film with a screening in the next two weeks, not just today.
// wide = the version inside the mobile modal, onDone closes it after picking a film
function HeaderSearch({ wide, onDone }: { wide?: boolean; onDone?: () => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  const lang = useLang()
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const [q] = useDebouncedValue(value.trim(), 200)
  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() })
  const hits = useQuery({
    queryKey: ['search', lang, q],
    queryFn: () => catalogApi.search(q),
    enabled: q.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
  const list = q ? hits.data ?? [] : []
  const typing = value.trim() !== q || (hits.isFetching && list.length === 0)

  const input = useRef<HTMLInputElement>(null)
  const open = (id: string) => {
    navigate(`/movies/${id}`)
    setValue('')
    combobox.closeDropdown()
    input.current?.blur()
    onDone?.()
  }

  return (
    <Box role="search" visibleFrom={wide ? undefined : 'md'}>
      {/* fixed like the header it hangs from, otherwise it lags a frame behind and jumps while you scroll.
          18px down = it opens just under the header's bottom line, not across it */}
      <Combobox store={combobox} onOptionSubmit={open} width={wide ? 'target' : 360}
        position={wide ? 'bottom' : 'bottom-end'} offset={wide ? 8 : 18} radius="md" floatingStrategy={wide ? 'absolute' : 'fixed'}>
        <Combobox.Target>
          <TextInput ref={input} w={wide ? '100%' : 220} radius="xl" size={wide ? 'md' : 'sm'} data-autofocus={wide || undefined}
            placeholder={t('nav.search')} aria-label={t('nav.search')}
            classNames={{ input: wide ? undefined : 'header-search-input' }}
            leftSection={<IconSearch size={15} />}
            rightSection={hits.isFetching ? <Loader size={14} color="dark.2" /> : null}
            value={value}
            onChange={(e) => {
              setValue(e.currentTarget.value)
              combobox.openDropdown()
            }}
            onFocus={() => combobox.openDropdown()}
            onBlur={() => combobox.closeDropdown()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setValue('')
              // nothing picked with the arrows yet: Enter just opens the top hit
              if (e.key === 'Enter' && combobox.getSelectedOptionIndex() === -1 && list[0]) {
                e.preventDefault()
                open(String(list[0].id))
              }
            }} />
        </Combobox.Target>
        <Combobox.Dropdown hidden={!value.trim()} p={6}>
          <Combobox.Options>
            {list.length > 0 ? list.map((h) => (
              <Combobox.Option key={h.id} value={String(h.id)} className="search-hit">
                <Group gap={12} wrap="nowrap">
                  {h.posterUrl
                    ? <img src={h.posterUrl} alt="" className="search-poster" />
                    : <span className="search-poster" />}
                  <Stack gap={3} style={{ minWidth: 0 }}>
                    <Text fw={650} fz={14} lh={1.25} truncate>{h.title}</Text>
                    <Group gap={8} wrap="nowrap">
                      {h.imdbRating != null && <ImdbRating value={h.imdbRating} />}
                      <Text fz={12} c="dark.1" truncate>
                        {[h.year, t('nav.nextShow', { when: `${f.day(toYmd(h.nextScreening))}, ${f.time(h.nextScreening)}` })]
                          .filter(Boolean).join(' · ')}
                      </Text>
                    </Group>
                  </Stack>
                </Group>
              </Combobox.Option>
            )) : (
              <Combobox.Empty py="sm" c="dark.1">{typing ? t('common.loading') : t('common.noResults')}</Combobox.Empty>
            )}
          </Combobox.Options>
        </Combobox.Dropdown>
      </Combobox>
    </Box>
  )
}

const COOKIE_KEY = 'cinema.cookies'

// only essential storage is used (sign-in, language), so this just tells people once and gets out of the way
function CookieNotice() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(() => localStorage.getItem(COOKIE_KEY) !== 'ok')
  const box = useRef<HTMLElement>(null)

  // while it's up the page gets that much room at the bottom (--cookie-space in index.css),
  // so the footer can scroll out from under it and a focused control is never hidden behind it
  useEffect(() => {
    const el = box.current
    if (!open || !el) return
    const root = document.documentElement
    const observer = new ResizeObserver(() => root.style.setProperty('--cookie-space', `${el.offsetHeight + 12}px`))
    observer.observe(el)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--cookie-space')
    }
  }, [open])

  if (!open) return null
  const close = () => {
    localStorage.setItem(COOKIE_KEY, 'ok')
    setOpen(false)
  }
  return (
    <section ref={box} className="cookie-notice" aria-label={t('footer.cookies')}>
      <Text size="sm" c="dark.0" lh={1.5}>{t('cookie.text')}</Text>
      <Group gap="xs" justify="flex-end" wrap="nowrap">
        <Button component={Link} to="/cookies" variant="subtle" color="gray" c="dark.1" size="compact-sm">{t('cookie.more')}</Button>
        <Button size="compact-sm" px="md" onClick={close}>{t('cookie.ok')}</Button>
      </Group>
    </section>
  )
}

// computed once at load, not during render
const YEAR = new Date().getFullYear()

// the networks' own home pages until the brand accounts go live
const SOCIALS = [
  { network: 'Instagram', href: 'https://www.instagram.com/', Icon: IconBrandInstagram },
  { network: 'Facebook', href: 'https://www.facebook.com/', Icon: IconBrandFacebook },
  { network: 'TikTok', href: 'https://www.tiktok.com/', Icon: IconBrandTiktok },
  { network: 'YouTube', href: 'https://www.youtube.com/', Icon: IconBrandYoutube },
]

function Footer() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const cinemas = useQuery({ queryKey: ['cinemas'], queryFn: catalogApi.cinemas, staleTime: Infinity })

  return (
    <footer className="site-footer">
      <Container size="xl" py={48}>
        <Grid gap={36}>
          <Grid.Col span={{ base: 12, md: 4 }}>
            <Stack gap="md" maw={300}>
              <Group gap={9} wrap="nowrap">
                <BrandMark />
                <Text fw={800} fz={21} lts="-0.02em">{t('brand')}</Text>
              </Group>
              <Text size="sm" c="dark.2" lh={1.6}>{t('footer.tagline')}</Text>
              <Group gap={6}>
                {SOCIALS.map(({ network, href, Icon }) => (
                  <ActionIcon key={network} component="a" href={href} target="_blank" rel="noreferrer" variant="default"
                    size="lg" radius="xl" className="social-btn" aria-label={t('footer.follow', { network })}>
                    <Icon size={18} stroke={1.7} />
                  </ActionIcon>
                ))}
              </Group>
            </Stack>
          </Grid.Col>
          <Grid.Col span={{ base: 6, md: 2 }}>
            <FooterColumn title={t('footer.explore')}>
              <FooterLink to="/">{t('nav.home')}</FooterLink>
              <FooterLink to="/cinemas">{t('nav.cinemas')}</FooterLink>
            </FooterColumn>
          </Grid.Col>
          <Grid.Col span={{ base: 6, md: 2 }}>
            <FooterColumn title={t('footer.account')}>
              {user ? (
                <>
                  <FooterLink to="/tickets">{t('nav.tickets')}</FooterLink>
                  <FooterLink to="/profile">{t('nav.profile')}</FooterLink>
                </>
              ) : (
                <>
                  <FooterLink to="/login">{t('nav.login')}</FooterLink>
                  <FooterLink to="/register">{t('nav.register')}</FooterLink>
                </>
              )}
            </FooterColumn>
          </Grid.Col>
          <Grid.Col span={{ base: 6, md: 2 }}>
            <FooterColumn title={t('footer.cinemas')}>
              {cinemas.data?.map((c) => <FooterLink key={c.id} to={`/?cinema=${c.id}`} note={c.address}>{c.name}</FooterLink>)}
            </FooterColumn>
          </Grid.Col>
          <Grid.Col span={{ base: 6, md: 2 }}>
            <FooterColumn title={t('footer.help')}>
              <FooterLink href={`mailto:${SUPPORT_EMAIL}`} note={SUPPORT_EMAIL}>{t('footer.support')}</FooterLink>
              <FooterLink to="/terms">{t('footer.terms')}</FooterLink>
              <FooterLink to="/privacy">{t('footer.privacy')}</FooterLink>
              <FooterLink to="/cookies">{t('footer.cookies')}</FooterLink>
            </FooterColumn>
          </Grid.Col>
        </Grid>
        <Divider color="dark.5" my={32} />
        <Group justify="space-between" align="center" gap="md">
          <Text size="xs" c="dark.2" lh={1.6}>{t('footer.rights', { year: YEAR })} · {t('footer.address')}</Text>
          <LanguageMenu />
        </Group>
      </Container>
    </footer>
  )
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap={12}>
      <Text fw={700} fz={14}>{title}</Text>
      <Stack gap={10}>{children}</Stack>
    </Stack>
  )
}

// to = page inside the app, href = anything else (mailto)
function FooterLink({ to, href, note, children }: { to?: string; href?: string; note?: string; children: ReactNode }) {
  const inner = (
    <>
      {children}
      {note && <Text span display="block" fz={12} c="dark.2" mt={2}>{note}</Text>}
    </>
  )
  return to
    ? <Anchor component={Link} to={to} c="dark.1" fz={14} lh={1.35}>{inner}</Anchor>
    : <Anchor href={href} c="dark.1" fz={14} lh={1.35}>{inner}</Anchor>
}

// fixed = the one in the header, it has to stay put with the header while the page scrolls
function LanguageMenu({ fixed }: { fixed?: boolean }) {
  const { t, i18n } = useTranslation()
  const lang = useLang()
  return (
    <Menu position="bottom-end" width={160} floatingStrategy={fixed ? 'fixed' : 'absolute'}>
      <Menu.Target>
        <Button variant="subtle" color="gray" c="dark.1" px={10} leftSection={<IconWorld size={17} />}
          aria-label={t('nav.languageNow', { name: lang.toUpperCase() })}
          rightSection={<IconChevronDown size={13} />}>
          {lang.toUpperCase()}
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {LANGUAGES.map((l) => (
          <Menu.Item key={l} onClick={() => i18n.changeLanguage(l)}
            rightSection={l === lang ? <IconCheck size={15} color="var(--mantine-color-red-5)" /> : null}>
            {LANGUAGE_NAMES[l]}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  )
}


function BrandMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <path fill="var(--mantine-color-red-6)"
        d="M5 4h16a3 3 0 0 1 3 3v3.2a2.8 2.8 0 0 0 0 5.6V19a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-3.2a2.8 2.8 0 0 0 0-5.6V7a3 3 0 0 1 3-3Z" />
      <path fill="#fff" d="M11 9.2v7.6l6-3.8-6-3.8Z" />
    </svg>
  )
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')
}
