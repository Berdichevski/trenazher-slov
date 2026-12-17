'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileJson,
  FileSpreadsheet,
  Flame,
  FolderPlus,
  Headphones,
  Home,
  Keyboard,
  Layers3,
  LogOut,
  Mic,
  MousePointer2,
  Plus,
  Search,
  Settings,
  Shuffle,
  Sparkles,
  Star,
  Swords,
  Target,
  Timer,
  Trash2,
  Trophy,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type User = {
  id: string;
  email: string;
  displayName: string;
  dailyGoal: number;
};
type ListeningSettings = {
  accent: 'en-US' | 'en-GB';
  voiceUri: string;
};
type Lesson = {
  id: string;
  title: string;
  description: string;
  sourceLanguage: string;
  targetLanguage: string;
  color: string;
  cardCount: number;
  studiedCount: number;
  createdAt: number;
  updatedAt: number;
};
type LessonUpdate = Pick<
  Lesson,
  'title' | 'description' | 'sourceLanguage' | 'targetLanguage' | 'color'
>;
type Card = {
  id: string;
  lessonId: string;
  term: string;
  definition: string;
  example: string;
  note: string;
  tags: string;
  favorite: boolean | number;
  box: number;
  ease: number;
  intervalDays: number;
  dueAt: number;
  reviewCount: number;
  lapses: number;
  correctStreak: number;
  createdAt: number;
  updatedAt: number;
};
type CardUpdate = Pick<Card, 'term' | 'definition' | 'example'>;
type SharedLesson = Omit<Lesson, 'studiedCount'> & { ownerName: string };
type SharedCard = Pick<
  Card,
  'id' | 'lessonId' | 'term' | 'definition' | 'example'
>;
type Activity = { createdAt: number; grade: number; mode: string };
type AppData = {
  user: User;
  lessons: Lesson[];
  cards: Card[];
  activity: Activity[];
  sharedLessons: SharedLesson[];
  sharedCards: SharedCard[];
};
type Pair = {
  term: string;
  definition: string;
  example?: string;
  note?: string;
  tags?: string[];
};
type View = 'home' | 'lessons' | 'train' | 'progress';
type Mode =
  | 'smart'
  | 'cards'
  | 'write'
  | 'choice'
  | 'listen'
  | 'match'
  | 'sprint'
  | 'truefalse';
type SessionMistake = {
  id: string;
  prompt: string;
  given: string;
  correct: string;
  mode: string;
};

declare global {
  interface Document {
    modelContext?: {
      registerTool: (
        tool: {
          name: string;
          title?: string;
          description: string;
          inputSchema: object;
          annotations?: {
            readOnlyHint?: boolean;
            untrustedContentHint?: boolean;
          };
          execute: (input: unknown) => Promise<unknown>;
        },
        options?: { signal?: AbortSignal },
      ) => void | Promise<void>;
    };
  }
}

const palette = [
  '#a9dcff',
  '#ffd5a8',
  '#d7c5ff',
  '#bce8c5',
  '#ffcbd2',
  '#f7df64',
];
const BOOT_TIME = Date.now();
const modeDetails: {
  id: Mode;
  title: string;
  text: string;
  icon: typeof Sparkles;
  color: string;
}[] = [
  {
    id: 'smart',
    title: 'Умный микс',
    text: 'Чередует задания и чаще возвращает сложное',
    icon: BrainCircuit,
    color: '#f7df64',
  },
  {
    id: 'cards',
    title: 'Карточки',
    text: 'Открывайте ответ и оценивайте, как запомнили',
    icon: Layers3,
    color: '#a9dcff',
  },
  {
    id: 'write',
    title: 'Письменный ответ',
    text: 'Введите перевод без подсказки',
    icon: Keyboard,
    color: '#d7c5ff',
  },
  {
    id: 'choice',
    title: 'Выбор ответа',
    text: 'Найдите верный вариант из четырёх',
    icon: MousePointer2,
    color: '#bce8c5',
  },
  {
    id: 'listen',
    title: 'Аудирование',
    text: 'Услышьте слово и запишите его',
    icon: Headphones,
    color: '#ffcbd2',
  },
  {
    id: 'match',
    title: 'Сопоставление',
    text: 'Соедините слова с их значениями',
    icon: Shuffle,
    color: '#ffd5a8',
  },
  {
    id: 'sprint',
    title: 'Спринт',
    text: 'Быстрые ответы и серия без ошибок',
    icon: Swords,
    color: '#a9dcff',
  },
  {
    id: 'truefalse',
    title: 'Верно / неверно',
    text: 'Проверьте, совпадает ли перевод',
    icon: Check,
    color: '#bce8c5',
  },
];

async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  headers.set('Content-Type', 'application/json');
  const response = await fetch(url, { ...options, headers });
  const result = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!response.ok)
    throw new Error(
      typeof result.error === 'string' ? result.error : 'Что-то пошло не так',
    );
  return result as T;
}

function normalizeAnswer(value: string) {
  return value
    .toLocaleLowerCase()
    .trim()
    .replace(/[.,!?;:()«»"']/g, '')
    .replace(/\s+/g, ' ');
}

function splitDefinitions(value: string) {
  const seen = new Set<string>();
  return value
    .split(/\r?\n|;|\//)
    .map((item) => item.trim())
    .filter((item) => {
      if (!item) return false;
      const key = normalizeAnswer(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function joinDefinitions(values: string[]) {
  return splitDefinitions(values.join('\n')).join('\n');
}

function formatDefinitions(value: string) {
  return splitDefinitions(value).join(' · ');
}

function pickDefinition(value: string, seed: string) {
  const definitions = splitDefinitions(value);
  return definitions[stableScore(seed) % Math.max(1, definitions.length)] ?? '';
}

function isAcceptedAnswer(value: string, acceptedAnswers: string[]) {
  const normalized = normalizeAnswer(value);
  return acceptedAnswers.some(
    (accepted) => normalizeAnswer(accepted) === normalized,
  );
}

function asText(value: unknown) {
  return typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
    ? String(value).trim()
    : '';
}

function asDefinitionText(value: unknown) {
  return Array.isArray(value)
    ? joinDefinitions(value.map(asText))
    : asText(value);
}

function stableScore(value: string) {
  let score = 0;
  for (let index = 0; index < value.length; index += 1)
    score = (score * 31 + value.charCodeAt(index)) >>> 0;
  return score;
}

function clockNow() {
  return new Date().getTime();
}

function parsePairs(raw: string): Pair[] {
  const source = raw.trim();
  if (!source) return [];
  try {
    const json = JSON.parse(source);
    const rows = Array.isArray(json)
      ? json
      : Array.isArray(json.cards)
        ? json.cards
        : [];
    const mapped = rows
      .map((item: Record<string, unknown>) => ({
        term: asText(item.term ?? item.word ?? item.front),
        definition: asDefinitionText(
          item.meanings ??
            item.translations ??
            item.definition ??
            item.translation ??
            item.meaning ??
            item.back,
        ),
        example: asText(item.example),
        note: asText(item.note),
        tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
      }))
      .filter((item: Pair) => item.term && item.definition);
    if (mapped.length) return mapped;
  } catch {
    /* Text formats are handled below. */
  }

  const lines = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const result: Pair[] = [];
  for (const line of lines) {
    const delimiter = [
      '\t',
      ' — ',
      ' – ',
      ' - ',
      ' -> ',
      ' => ',
      ' = ',
      ';',
      '|',
    ].find((candidate) => line.includes(candidate));
    if (delimiter) {
      const [term, ...rest] = line.split(delimiter);
      const definition = rest.join(delimiter);
      if (term.trim() && definition.trim())
        result.push({ term: term.trim(), definition: definition.trim() });
    }
  }
  if (!result.length && lines.length > 1) {
    for (let index = 0; index < lines.length - 1; index += 2)
      result.push({ term: lines[index], definition: lines[index + 1] });
  }
  return result;
}

function formatDateLabel() {
  return new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
    .format(new Date())
    .toLocaleUpperCase('ru-RU');
}

function formatDueRelative(dueAt: number, now = BOOT_TIME) {
  const difference = dueAt - now;
  if (difference <= 0) return 'уже можно повторять';
  const minutes = Math.max(1, Math.round(difference / 60000));
  if (minutes < 60) return `через ${minutes} мин`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `через ${hours} ч`;
  const days = Math.round(hours / 24);
  return `через ${days} дн`;
}

function formatDueDate(dueAt: number) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dueAt));
}

function calculateReviewDueAt(card: Card, grade: number, now = clockNow()) {
  if (grade === 0) return now + 10 * 60 * 1000;
  if (grade === 1) {
    const days = Math.max(1, Math.round(Math.max(1, card.intervalDays) * 1.2));
    return now + days * 86400000;
  }
  if (grade === 2) {
    const days =
      card.intervalDays < 1
        ? 2
        : Math.max(2, Math.round(card.intervalDays * card.ease));
    return now + days * 86400000;
  }
  const days =
    card.intervalDays < 1
      ? 4
      : Math.max(4, Math.round(card.intervalDays * (card.ease + 0.65)));
  return now + days * 86400000;
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toLocaleUpperCase('ru-RU') || 'RM'
  );
}

function pickEnglishVoice(
  voices: SpeechSynthesisVoice[],
  accent: ListeningSettings['accent'],
  voiceUri: string,
) {
  const selected = voices.find((voice) => voice.voiceURI === voiceUri);
  if (selected) return selected;
  return [...voices].sort((first, second) => {
    const rank = (voice: SpeechSynthesisVoice) => {
      const exactAccent = voice.lang.toLowerCase() === accent.toLowerCase();
      const premiumName =
        /(natural|online|neural|google|aria|ryan|samantha|daniel)/i.test(
          voice.name,
        );
      return Number(exactAccent) * 4 + Number(premiumName) * 2;
    };
    return rank(second) - rank(first);
  })[0];
}

export default function RenMemberApp() {
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<AppData | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>('home');
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importLessonId, setImportLessonId] = useState<string | null>(null);
  const [deleteLesson, setDeleteLesson] = useState<Lesson | null>(null);
  const [toast, setToast] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [englishVoices, setEnglishVoices] = useState<SpeechSynthesisVoice[]>(
    [],
  );
  const [listeningSettings, setListeningSettings] = useState<ListeningSettings>(
    { accent: 'en-US', voiceUri: '' },
  );

  const loadData = useCallback(async () => {
    const loaded = await api<AppData>('/api/data');
    setData(loaded);
    setUser(loaded.user);
  }, []);

  useEffect(() => {
    api<{ user: User }>('/api/auth')
      .then(async ({ user: signedIn }) => {
        setUser(signedIn);
        await loadData();
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, [loadData]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const updateEnglishVoices = () => {
      setEnglishVoices(
        window.speechSynthesis
          .getVoices()
          .filter((voice) => voice.lang.toLowerCase().startsWith('en')),
      );
    };
    updateEnglishVoices();
    window.speechSynthesis.addEventListener(
      'voiceschanged',
      updateEnglishVoices,
    );
    return () =>
      window.speechSynthesis.removeEventListener(
        'voiceschanged',
        updateEnglishVoices,
      );
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem('renmember:listening-settings');
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved) as Partial<ListeningSettings>;
      if (parsed.accent === 'en-US' || parsed.accent === 'en-GB')
        queueMicrotask(() =>
          setListeningSettings({
            accent: parsed.accent as ListeningSettings['accent'],
            voiceUri:
              typeof parsed.voiceUri === 'string' ? parsed.voiceUri : '',
          }),
        );
    } catch {
      window.localStorage.removeItem('renmember:listening-settings');
    }
  }, []);

  useEffect(() => {
    const context = document.modelContext;
    if (!context?.registerTool || !user || !data) return;
    const lifecycle = new AbortController();
    void Promise.resolve(
      context.registerTool(
        {
          name: 'create_lesson',
          title: 'Создать урок',
          description: 'Создаёт новый персональный урок в RenMember.',
          inputSchema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              description: { type: 'string' },
            },
            required: ['title'],
            additionalProperties: false,
          },
          annotations: { readOnlyHint: false, untrustedContentHint: false },
          async execute(input) {
            const value = input as { title?: string; description?: string };
            if (!value.title?.trim())
              throw new Error('Название урока обязательно');
            const result = await api<{ id: string }>('/api/data', {
              method: 'POST',
              body: JSON.stringify({
                action: 'createLesson',
                title: value.title,
                description: value.description ?? '',
              }),
            });
            await loadData();
            return { lessonId: result.id, created: true };
          },
        },
        { signal: lifecycle.signal },
      ),
    ).catch(() => undefined);
    void Promise.resolve(
      context.registerTool(
        {
          name: 'import_cards',
          title: 'Импортировать карточки',
          description:
            'Добавляет несколько пар слово-значение в существующий урок RenMember.',
          inputSchema: {
            type: 'object',
            properties: {
              lessonId: { type: 'string' },
              cards: {
                type: 'array',
                minItems: 1,
                maxItems: 500,
                items: {
                  type: 'object',
                  properties: {
                    term: { type: 'string' },
                    definition: { type: 'string' },
                    example: { type: 'string' },
                  },
                  required: ['term', 'definition'],
                  additionalProperties: false,
                },
              },
            },
            required: ['lessonId', 'cards'],
            additionalProperties: false,
          },
          annotations: { readOnlyHint: false, untrustedContentHint: true },
          async execute(input) {
            const value = input as { lessonId?: string; cards?: Pair[] };
            if (
              !value.lessonId ||
              !Array.isArray(value.cards) ||
              !value.cards.length
            )
              throw new Error('Нужны lessonId и хотя бы одна карточка');
            const result = await api<{ imported: number }>('/api/data', {
              method: 'POST',
              body: JSON.stringify({
                action: 'importCards',
                lessonId: value.lessonId,
                cards: value.cards,
              }),
            });
            await loadData();
            return { imported: result.imported, lessonId: value.lessonId };
          },
        },
        { signal: lifecycle.signal },
      ),
    ).catch(() => undefined);
    return () => lifecycle.abort();
  }, [user, data, loadData]);

  if (loading) return <LoadingScreen />;
  if (!user)
    return (
      <AuthScreen
        onAuthenticated={async (signedIn) => {
          setUser(signedIn);
          await loadData();
        }}
      />
    );
  if (!data) return <LoadingScreen />;

  const updateListeningSettings = (next: ListeningSettings) => {
    setListeningSettings(next);
    window.localStorage.setItem(
      'renmember:listening-settings',
      JSON.stringify(next),
    );
  };

  const logout = async () => {
    await api('/api/auth', { method: 'DELETE' });
    setUser(null);
    setData(null);
  };

  const deleteSelectedLesson = async () => {
    if (!deleteLesson) return;
    await api('/api/data', {
      method: 'POST',
      body: JSON.stringify({
        action: 'deleteLesson',
        lessonId: deleteLesson.id,
      }),
    });
    setDeleteLesson(null);
    setToast('Урок удалён');
    await loadData();
  };

  return (
    <main className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      <div className="mx-auto grid min-h-screen max-w-[1600px] grid-cols-[240px_minmax(0,1fr)] max-lg:grid-cols-1">
        <Sidebar
          view={view}
          setView={setView}
          dueCount={data.cards.filter((card) => card.dueAt <= BOOT_TIME).length}
          onLogout={logout}
        />
        <section className="min-w-0 px-5 pb-24 pt-5 sm:px-9 lg:px-12 xl:px-16">
          <Topbar
            user={user}
            setView={setView}
            onImport={() => {
              setImportLessonId(null);
              setImportOpen(true);
            }}
            onSettings={() => setSettingsOpen(true)}
            onLogout={logout}
          />
          {view === 'home' && (
            <Dashboard
              data={data}
              now={BOOT_TIME}
              setView={setView}
              onImport={() => {
                setImportLessonId(null);
                setImportOpen(true);
              }}
              onCreate={() => setCreateOpen(true)}
            />
          )}
          {view === 'lessons' && (
            <LessonsView
              data={data}
              onImport={(lessonId) => {
                setImportLessonId(lessonId ?? null);
                setImportOpen(true);
              }}
              onCreate={() => setCreateOpen(true)}
              onDelete={setDeleteLesson}
              onChanged={loadData}
            />
          )}
          {view === 'train' && (
            <TrainingView
              data={data}
              onBack={() => setView('home')}
              onChanged={loadData}
              englishVoices={englishVoices}
              listeningSettings={listeningSettings}
            />
          )}
          {view === 'progress' && <ProgressView data={data} now={BOOT_TIME} />}
        </section>
      </div>
      <MobileNav view={view} setView={setView} />
      <CreateLessonDialog
        open={createOpen}
        setOpen={setCreateOpen}
        onCreated={async (lessonId) => {
          await loadData();
          setCreateOpen(false);
          setImportLessonId(lessonId);
          setImportOpen(true);
          setToast('Урок создан — добавьте карточки');
        }}
      />
      <ImportDialog
        open={importOpen}
        setOpen={(open) => {
          setImportOpen(open);
          if (!open) setImportLessonId(null);
        }}
        lessons={data.lessons}
        fixedLessonId={importLessonId}
        onImported={async (count) => {
          await loadData();
          setImportOpen(false);
          setImportLessonId(null);
          setToast(`Добавлено карточек: ${count}`);
        }}
      />
      <SettingsDialog
        open={settingsOpen}
        setOpen={setSettingsOpen}
        user={user}
        englishVoices={englishVoices}
        settings={listeningSettings}
        onChange={updateListeningSettings}
      />
      <AlertDialog
        open={Boolean(deleteLesson)}
        onOpenChange={(open) => !open && setDeleteLesson(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Удалить урок «{deleteLesson?.title}»?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Все карточки и история занятий этого урока будут удалены
              безвозвратно.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={deleteSelectedLesson}
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {toast && (
        <output className="fixed bottom-20 left-1/2 z-[80] -translate-x-1/2 rounded-full bg-[var(--ink)] px-5 py-3 text-sm font-bold text-white shadow-xl lg:bottom-6">
          {toast}
        </output>
      )}
    </main>
  );
}

function LoadingScreen() {
  return (
    <main className="grid min-h-screen place-items-center bg-[var(--canvas)]">
      <div className="text-center">
        <div className="mx-auto mb-5 grid size-14 animate-pulse place-items-center rounded-[18px] bg-[var(--brand)] text-2xl font-black text-white">
          R
        </div>
        <p className="font-bold">Готовим ваши уроки…</p>
      </div>
    </main>
  );
}

function AuthScreen({
  onAuthenticated,
}: {
  onAuthenticated: (user: User) => Promise<void>;
}) {
  const [kind, setKind] = useState<'login' | 'register'>('register');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: {
    preventDefault: () => void;
    currentTarget: HTMLFormElement;
  }) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      const result = await api<{ user: User }>('/api/auth', {
        method: 'POST',
        body: JSON.stringify({
          action: kind,
          displayName: form.get('displayName'),
          email: form.get('email'),
          password: form.get('password'),
        }),
      });
      await onAuthenticated(result.user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось войти');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-canvas min-h-screen overflow-hidden bg-[var(--ink)] px-5 py-8 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center justify-center gap-16 lg:justify-between">
        <section className="hidden max-w-xl lg:block">
          <div className="mb-12 flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-[15px] bg-[var(--brand)] text-xl font-black">
              R
            </span>
            <span className="text-2xl font-black tracking-[-0.04em]">
              RenMember
            </span>
          </div>
          <Badge className="mb-6 rounded-full bg-[var(--sun)] px-4 py-2 text-[var(--ink)]">
            Учёба, которая подстраивается под вас
          </Badge>
          <h1 className="text-6xl font-black leading-[.96] tracking-[-0.06em]">
            Слова остаются
            <br />с вами надолго.
          </h1>
          <p className="mt-7 max-w-lg text-lg leading-8 text-white/65">
            Добавляйте материал как удобно, разбивайте его на уроки и повторяйте
            именно то, что начинает забываться.
          </p>
          <div className="mt-10 flex gap-8 text-sm">
            <div>
              <b className="block text-2xl text-[var(--sun)]">8</b>
              <span className="text-white/55">режимов занятий</span>
            </div>
            <div>
              <b className="block text-2xl text-[var(--sun)]">∞</b>
              <span className="text-white/55">своих уроков</span>
            </div>
            <div>
              <b className="block text-2xl text-[var(--sun)]">1</b>
              <span className="text-white/55">умный план</span>
            </div>
          </div>
        </section>
        <section className="w-full max-w-[440px] rounded-[30px] bg-white p-6 text-[var(--ink)] shadow-[14px_14px_0_#f7df64] sm:p-9">
          <div className="mb-7 flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-[14px] bg-[var(--brand)] text-lg font-black text-white">
              R
            </span>
            <span className="text-xl font-black">RenMember</span>
          </div>
          <p className="text-sm font-bold text-[var(--brand)]">
            {kind === 'register' ? 'НОВЫЙ АККАУНТ' : 'С ВОЗВРАЩЕНИЕМ'}
          </p>
          <h2 className="mt-2 text-3xl font-black tracking-[-0.045em]">
            {kind === 'register' ? 'Начните запоминать' : 'Продолжим учиться'}
          </h2>
          <form className="mt-7 space-y-4" onSubmit={submit}>
            {kind === 'register' && (
              <label htmlFor="auth-display-name" className="field-label">
                Как вас зовут
                <Input
                  id="auth-display-name"
                  name="displayName"
                  placeholder="Алексей"
                  autoComplete="name"
                  className="mt-2 h-12 rounded-xl"
                />
              </label>
            )}
            <label htmlFor="auth-email" className="field-label">
              Email
              <Input
                id="auth-email"
                name="email"
                type="email"
                required
                placeholder="name@example.com"
                autoComplete="email"
                className="mt-2 h-12 rounded-xl"
              />
            </label>
            <label htmlFor="auth-password" className="field-label">
              Пароль
              <Input
                id="auth-password"
                name="password"
                type="password"
                required
                minLength={8}
                placeholder="Не менее 8 символов"
                autoComplete={
                  kind === 'login' ? 'current-password' : 'new-password'
                }
                className="mt-2 h-12 rounded-xl"
              />
            </label>
            {error && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
              >
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={busy}
              className="h-12 w-full rounded-xl bg-[var(--brand)] text-base font-bold text-white hover:bg-[#315fe0]"
            >
              {busy
                ? 'Подождите…'
                : kind === 'register'
                  ? 'Создать аккаунт'
                  : 'Войти'}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-[var(--muted-ink)]">
            {kind === 'register' ? 'Уже есть аккаунт?' : 'Ещё нет аккаунта?'}{' '}
            <button
              className="font-bold text-[var(--brand)]"
              onClick={() => {
                setKind(kind === 'register' ? 'login' : 'register');
                setError('');
              }}
            >
              {kind === 'register' ? 'Войти' : 'Зарегистрироваться'}
            </button>
          </p>
        </section>
      </div>
    </main>
  );
}

function Sidebar({
  view,
  setView,
  dueCount,
  onLogout,
}: {
  view: View;
  setView: (view: View) => void;
  dueCount: number;
  onLogout: () => void;
}) {
  const items: { id: View; title: string; icon: typeof Home }[] = [
    { id: 'home', title: 'Главная', icon: Home },
    { id: 'lessons', title: 'Мои уроки', icon: Layers3 },
    { id: 'train', title: 'Тренировка', icon: Sparkles },
    { id: 'progress', title: 'Прогресс', icon: Trophy },
  ];
  return (
    <aside className="sticky top-0 flex h-screen flex-col border-r border-[var(--line)] bg-white px-5 py-6 max-lg:hidden">
      <button
        className="mb-10 flex items-center gap-3 px-2"
        onClick={() => setView('home')}
      >
        <span className="grid size-10 place-items-center rounded-[14px] bg-[var(--brand)] text-lg font-black text-white">
          R
        </span>
        <span className="text-xl font-extrabold tracking-[-0.04em]">
          RenMember
        </span>
      </button>
      <nav className="space-y-1" aria-label="Основная навигация">
        {items.map(({ id, title, icon: Icon }) => (
          <button
            key={id}
            className={`nav-item w-full ${view === id ? 'nav-item-active' : ''}`}
            onClick={() => setView(id)}
          >
            <Icon size={19} />
            {title}
            {id === 'train' && dueCount > 0 && (
              <span className="ml-auto rounded-full bg-[var(--sun)] px-2 py-0.5 text-xs text-[var(--ink)]">
                {dueCount}
              </span>
            )}
          </button>
        ))}
      </nav>
      <div className="mt-auto rounded-[22px] bg-[var(--ink)] p-5 text-white">
        <Flame className="mb-4 text-[var(--sun)]" size={25} />
        <p className="text-sm font-bold">Главное — регулярность</p>
        <p className="mt-1 text-xs leading-5 text-white/60">
          Даже пять минут повторения укрепляют память.
        </p>
      </div>
      <button onClick={onLogout} className="nav-item mt-3 w-full">
        <LogOut size={18} />
        Выйти
      </button>
    </aside>
  );
}

function MobileNav({
  view,
  setView,
}: {
  view: View;
  setView: (view: View) => void;
}) {
  const items: { id: View; title: string; icon: typeof Home }[] = [
    { id: 'home', title: 'Главная', icon: Home },
    { id: 'lessons', title: 'Уроки', icon: Layers3 },
    { id: 'train', title: 'Учить', icon: Sparkles },
    { id: 'progress', title: 'Прогресс', icon: Trophy },
  ];
  return (
    <nav
      aria-label="Мобильная навигация"
      className="fixed inset-x-3 bottom-3 z-40 hidden h-16 grid-cols-4 rounded-[20px] border border-white/10 bg-[var(--ink)] p-1.5 shadow-2xl max-lg:grid"
    >
      {items.map(({ id, title, icon: Icon }) => (
        <button
          key={id}
          onClick={() => setView(id)}
          className={`flex flex-col items-center justify-center gap-1 rounded-[14px] text-[11px] font-bold ${view === id ? 'bg-white text-[var(--ink)]' : 'text-white/60'}`}
        >
          <Icon size={18} />
          {title}
        </button>
      ))}
    </nav>
  );
}

function Topbar({
  user,
  setView,
  onImport,
  onSettings,
  onLogout,
}: {
  user: User;
  setView: (view: View) => void;
  onImport: () => void;
  onSettings: () => void;
  onLogout: () => void;
}) {
  const [accountOpen, setAccountOpen] = useState(false);
  return (
    <header className="mb-10 flex items-center justify-between gap-4">
      <button
        className="flex items-center gap-3 lg:hidden"
        onClick={() => setView('home')}
      >
        <span className="grid size-9 place-items-center rounded-xl bg-[var(--brand)] font-black text-white">
          R
        </span>
        <span className="font-extrabold">RenMember</span>
      </button>
      <button
        onClick={() => setView('lessons')}
        className="flex h-11 w-full max-w-md items-center gap-3 rounded-2xl border border-[var(--line)] bg-white px-4 text-sm text-[var(--muted-ink)] max-lg:hidden"
      >
        <Search size={18} />
        Найти слово или урок…
      </button>
      <div className="ml-auto flex items-center gap-3">
        <Button
          variant="outline"
          onClick={onImport}
          className="rounded-xl border-[var(--line)] bg-white"
        >
          <Plus />
          Импорт
        </Button>
        <div className="relative">
          <button
            aria-label={`Профиль ${user.displayName}`}
            aria-haspopup="menu"
            aria-expanded={accountOpen}
            onClick={() => setAccountOpen((open) => !open)}
            className="grid size-11 place-items-center rounded-full bg-[#ffd7cb] font-extrabold text-[#993c2a] ring-offset-2 transition hover:ring-2 hover:ring-[var(--brand)]"
          >
            {initials(user.displayName)}
          </button>
          {accountOpen && (
            <div
              role="menu"
              className="absolute right-0 top-14 z-50 w-64 rounded-2xl border border-[var(--line)] bg-white p-2 shadow-xl"
            >
              <div className="border-b border-[var(--line)] px-3 py-2.5">
                <p className="truncate text-sm font-black">
                  {user.displayName}
                </p>
                <p className="truncate text-xs text-[var(--muted-ink)]">
                  {user.email}
                </p>
              </div>
              <button
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false);
                  onSettings();
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-bold hover:bg-[var(--canvas)]"
              >
                <Settings size={17} />
                Настройки
              </button>
              <button
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-red-700 hover:bg-red-50"
              >
                <LogOut size={17} />
                Выйти
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function SettingsDialog({
  open,
  setOpen,
  user,
  englishVoices,
  settings,
  onChange,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  user: User;
  englishVoices: SpeechSynthesisVoice[];
  settings: ListeningSettings;
  onChange: (settings: ListeningSettings) => void;
}) {
  const selectedVoiceUri = englishVoices.some(
    (voice) => voice.voiceURI === settings.voiceUri,
  )
    ? settings.voiceUri
    : '';
  const previewVoice = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      'Hello! This is your RenMember pronunciation voice.',
    );
    const chosenVoice = pickEnglishVoice(
      englishVoices,
      settings.accent,
      selectedVoiceUri,
    );
    if (chosenVoice) utterance.voice = chosenVoice;
    utterance.lang = chosenVoice?.lang ?? settings.accent;
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg rounded-[28px]">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black">Настройки</DialogTitle>
          <DialogDescription>
            Аккаунт {user.email}. Настройки голоса сохраняются на этом
            устройстве.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2 rounded-2xl bg-[var(--canvas)] p-5">
          <div className="mb-4 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[var(--brand)] text-white">
              <Headphones size={20} />
            </span>
            <div>
              <p className="font-black">Аудирование</p>
              <p className="text-xs text-[var(--muted-ink)]">
                Произношение английских слов и фраз
              </p>
            </div>
          </div>
          <label className="field-label" htmlFor="listening-accent">
            Акцент
            <NativeSelect
              id="listening-accent"
              value={settings.accent}
              onChange={(event) =>
                onChange({
                  accent: event.target.value as 'en-US' | 'en-GB',
                  voiceUri: '',
                })
              }
              className="mt-2 [&>select]:h-11 [&>select]:rounded-xl [&>select]:bg-white"
            >
              <NativeSelectOption value="en-US">
                Американский английский
              </NativeSelectOption>
              <NativeSelectOption value="en-GB">
                Британский английский
              </NativeSelectOption>
            </NativeSelect>
          </label>
          <label className="field-label mt-4" htmlFor="listening-voice">
            Голос
            <NativeSelect
              id="listening-voice"
              value={selectedVoiceUri}
              onChange={(event) =>
                onChange({ ...settings, voiceUri: event.target.value })
              }
              className="mt-2 [&>select]:h-11 [&>select]:rounded-xl [&>select]:bg-white"
            >
              <NativeSelectOption value="">
                Лучший доступный голос
              </NativeSelectOption>
              {englishVoices.map((voice) => (
                <NativeSelectOption key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.name} · {voice.lang}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <Button
            type="button"
            variant="outline"
            className="mt-4 w-full rounded-xl bg-white"
            onClick={previewVoice}
          >
            <Volume2 size={17} />
            Послушать пример
          </Button>
          {!englishVoices.length && (
            <p className="mt-3 text-xs leading-5 text-[var(--muted-ink)]">
              Браузер пока не сообщил доступные голоса. RenMember всё равно
              задаст английский язык произношения автоматически.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            type="button"
            className="rounded-xl bg-[var(--ink)] text-white"
            onClick={() => setOpen(false)}
          >
            Готово
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Dashboard({
  data,
  now,
  setView,
  onImport,
  onCreate,
}: {
  data: AppData;
  now: number;
  setView: (view: View) => void;
  onImport: () => void;
  onCreate: () => void;
}) {
  const due = data.cards.filter((card) => card.dueAt <= now);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayReviews = data.activity.filter(
    (item) => item.createdAt >= today.getTime(),
  ).length;
  const dailyPercent = Math.min(
    100,
    Math.round((todayReviews / Math.max(1, data.user.dailyGoal)) * 100),
  );
  const recent = data.lessons.slice(0, 3);
  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mb-2 text-sm font-bold text-[var(--brand)]">
            {formatDateLabel()}
          </p>
          <h1 className="text-[clamp(2.2rem,5vw,4rem)] font-black leading-[.96] tracking-[-0.06em]">
            Что запомним
            <br />
            сегодня?
          </h1>
        </div>
        <Button
          onClick={() => setView('train')}
          className="h-12 rounded-2xl bg-[var(--brand)] px-6 text-base font-bold text-white shadow-[0_8px_0_#153fb8] hover:bg-[#315fe0] active:translate-y-1 active:shadow-[0_4px_0_#153fb8]"
        >
          <Sparkles />
          Начать повторение
        </Button>
      </div>
      <section className="review-card mb-10 overflow-hidden rounded-[28px] border-2 border-[var(--ink)] bg-[var(--sun)] p-6 sm:p-8">
        <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_.8fr]">
          <div>
            <Badge className="mb-5 rounded-full bg-white text-[var(--ink)]">
              На сегодня
            </Badge>
            <h2 className="max-w-xl text-3xl font-black leading-tight tracking-[-0.04em] sm:text-4xl">
              {due.length
                ? `${due.length} ${due.length === 1 ? 'карточка готова' : 'карточек готовы'} к повторению`
                : 'План на сегодня выполнен'}
            </h2>
            <p className="mt-3 max-w-lg text-base leading-7 text-[var(--muted-ink)]">
              {due.length
                ? 'Алгоритм собрал новые, трудные и забывающиеся слова в одну короткую сессию.'
                : 'Можно закрепить любой урок ещё раз или добавить свежий материал.'}
            </p>
          </div>
          <div className="rounded-[24px] border-2 border-[var(--ink)] bg-white p-5 shadow-[6px_6px_0_var(--ink)]">
            <div className="mb-5 flex items-center justify-between">
              <span className="text-sm font-bold">Дневная цель</span>
              <span className="text-sm font-black">
                {todayReviews} / {data.user.dailyGoal}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-[#e8e5dd]">
              <div
                className="h-full rounded-full bg-[var(--brand)] transition-all"
                style={{ width: `${dailyPercent}%` }}
              />
            </div>
            <div className="mt-5 flex items-center gap-3 text-sm text-[var(--muted-ink)]">
              <BookOpen size={18} className="text-[var(--brand)]" />
              {due.length
                ? `Ещё примерно ${Math.max(2, Math.ceil(due.length * 0.45))} минут`
                : 'Отличная работа — цель достигнута'}
            </div>
          </div>
        </div>
      </section>
      <section>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-[var(--muted-ink)]">
              ВАША БИБЛИОТЕКА
            </p>
            <h2 className="mt-1 text-2xl font-black tracking-[-0.035em]">
              Недавние уроки
            </h2>
          </div>
          <Button
            variant="ghost"
            onClick={() => setView('lessons')}
            className="font-bold text-[var(--brand)]"
          >
            Все уроки →
          </Button>
        </div>
        {recent.length ? (
          <div className="grid gap-4 md:grid-cols-3">
            {recent.map((lesson) => (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                onClick={() => setView('lessons')}
              />
            ))}
          </div>
        ) : (
          <EmptyLessons onCreate={onCreate} />
        )}
      </section>
      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        <QuickAction
          icon={FolderPlus}
          title="Новый урок"
          text="Соберите отдельную тему"
          onClick={onCreate}
        />
        <QuickAction
          icon={Upload}
          title="Быстрый импорт"
          text="Текст, таблица или файл"
          onClick={onImport}
        />
        <QuickAction
          icon={BrainCircuit}
          title="Умная сессия"
          text="Повторить самое важное"
          onClick={() => setView('train')}
        />
      </section>
    </>
  );
}

function LessonCard({
  lesson,
  onClick,
}: {
  lesson: Lesson;
  onClick: () => void;
}) {
  const progress = lesson.cardCount
    ? Math.round((Number(lesson.studiedCount) / Number(lesson.cardCount)) * 100)
    : 0;
  return (
    <button
      onClick={onClick}
      className="lesson-card rounded-[22px] border border-[var(--line)] bg-white p-5 text-left"
    >
      <div
        className="mb-7 grid size-12 place-items-center rounded-2xl"
        style={{ background: lesson.color }}
      >
        <Layers3 size={22} />
      </div>
      <h3 className="line-clamp-1 text-lg font-extrabold tracking-tight">
        {lesson.title}
      </h3>
      <p className="mt-1 text-sm text-[var(--muted-ink)]">
        {lesson.cardCount} слов и фраз
      </p>
      <div className="mt-5 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#eceae4]">
          <div
            className="h-full rounded-full bg-[var(--ink)]"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="text-xs font-bold">{progress}%</span>
      </div>
    </button>
  );
}

function QuickAction({
  icon: Icon,
  title,
  text,
  onClick,
}: {
  icon: typeof Plus;
  title: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-4 rounded-[20px] border border-[var(--line)] bg-white p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg"
    >
      <span className="grid size-11 place-items-center rounded-2xl bg-[#e9efff] text-[var(--brand)]">
        <Icon size={20} />
      </span>
      <span>
        <b className="block text-sm">{title}</b>
        <span className="text-xs text-[var(--muted-ink)]">{text}</span>
      </span>
    </button>
  );
}

function EmptyLessons({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="rounded-[26px] border-2 border-dashed border-[var(--line)] bg-white/50 px-6 py-12 text-center">
      <FolderPlus className="mx-auto mb-4 text-[var(--brand)]" />
      <h3 className="font-black">Создайте первый урок</h3>
      <p className="mt-2 text-sm text-[var(--muted-ink)]">
        Например: «Путешествия», «Термины по биологии» или «Цитаты».
      </p>
      <Button
        onClick={onCreate}
        className="mt-5 rounded-xl bg-[var(--brand)] text-white"
      >
        <Plus />
        Создать урок
      </Button>
    </div>
  );
}

function LessonInlineEditor({
  lesson,
  onSave,
}: {
  lesson: Lesson;
  onSave: (update: LessonUpdate) => Promise<void>;
}) {
  const [title, setTitle] = useState(lesson.title);
  const [description, setDescription] = useState(lesson.description);
  const [sourceLanguage, setSourceLanguage] = useState(lesson.sourceLanguage);
  const [targetLanguage, setTargetLanguage] = useState(lesson.targetLanguage);
  const [color, setColor] = useState(lesson.color);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dirty =
    title !== lesson.title ||
    description !== lesson.description ||
    sourceLanguage !== lesson.sourceLanguage ||
    targetLanguage !== lesson.targetLanguage ||
    color !== lesson.color;
  const submit = async (event: { preventDefault: () => void }) => {
    event.preventDefault();
    const update = {
      title: title.trim(),
      description: description.trim(),
      sourceLanguage: sourceLanguage.trim(),
      targetLanguage: targetLanguage.trim(),
      color,
    };
    if (!update.title) {
      setError('Название урока не может быть пустым');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSave(update);
      setTitle(update.title);
      setDescription(update.description);
      setSourceLanguage(update.sourceLanguage);
      setTargetLanguage(update.targetLanguage);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Не удалось сохранить урок',
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="min-w-0 flex-1 space-y-3">
      <label
        htmlFor={`lesson-title-${lesson.id}`}
        className="block text-sm font-bold text-[var(--muted-ink)]"
      >
        Название урока
        <Input
          id={`lesson-title-${lesson.id}`}
          value={title}
          maxLength={100}
          onChange={(event) => setTitle(event.target.value)}
          className="mt-1 h-12 rounded-xl text-lg font-black text-[var(--ink)]"
        />
      </label>
      <label
        htmlFor={`lesson-description-${lesson.id}`}
        className="block text-sm font-bold text-[var(--muted-ink)]"
      >
        Описание
        <Textarea
          id={`lesson-description-${lesson.id}`}
          value={description}
          maxLength={500}
          rows={2}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Без описания"
          className="mt-1 min-h-20 resize-y rounded-xl text-[var(--ink)]"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label
          htmlFor={`lesson-source-language-${lesson.id}`}
          className="block text-sm font-bold text-[var(--muted-ink)]"
        >
          Изучаемый язык
          <Input
            id={`lesson-source-language-${lesson.id}`}
            value={sourceLanguage}
            maxLength={40}
            onChange={(event) => setSourceLanguage(event.target.value)}
            className="mt-1 h-11 rounded-xl text-[var(--ink)]"
          />
        </label>
        <label
          htmlFor={`lesson-target-language-${lesson.id}`}
          className="block text-sm font-bold text-[var(--muted-ink)]"
        >
          Язык значений
          <Input
            id={`lesson-target-language-${lesson.id}`}
            value={targetLanguage}
            maxLength={40}
            onChange={(event) => setTargetLanguage(event.target.value)}
            className="mt-1 h-11 rounded-xl text-[var(--ink)]"
          />
        </label>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="block text-sm font-bold text-[var(--muted-ink)]">
            Цвет
          </span>
          <div className="mt-2 flex gap-2">
            {palette.map((option) => (
              <button
                key={option}
                type="button"
                aria-label={`Выбрать цвет ${option}`}
                aria-pressed={color === option}
                onClick={() => setColor(option)}
                className={`size-7 rounded-full border-2 transition ${color === option ? 'scale-110 border-[var(--ink)]' : 'border-transparent'}`}
                style={{ background: option }}
              />
            ))}
          </div>
        </div>
        <Button
          type="submit"
          disabled={busy || !dirty || !title.trim()}
          className="rounded-xl bg-[var(--brand)] text-white"
        >
          <Check />
          {busy ? 'Сохраняем…' : dirty ? 'Сохранить изменения' : 'Сохранено'}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-600">
          {error}
        </p>
      )}
    </form>
  );
}

function CardInlineEditor({
  card,
  onSave,
  onFavorite,
  onDelete,
}: {
  card: Card;
  onSave: (update: CardUpdate) => Promise<void>;
  onFavorite: () => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [term, setTerm] = useState(card.term);
  const [definitions, setDefinitions] = useState(() => {
    const values = splitDefinitions(card.definition);
    return values.length ? values : [''];
  });
  const [example, setExample] = useState(card.example);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const definition = joinDefinitions(definitions);
  const dirty =
    term !== card.term ||
    definition !== joinDefinitions(splitDefinitions(card.definition)) ||
    example !== card.example;
  const submit = async (event: { preventDefault: () => void }) => {
    event.preventDefault();
    const update = {
      term: term.trim(),
      definition: definition.trim(),
      example: example.trim(),
    };
    if (!update.term || !update.definition) {
      setError('Заполните слово или фразу и его значение');
      return;
    }
    if (update.definition.length > 600) {
      setError('Список значений слишком длинный — сократите его до 600 знаков');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSave(update);
      setTerm(update.term);
      setDefinitions(splitDefinitions(update.definition));
      setExample(update.example);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Не удалось сохранить карточку',
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      onSubmit={submit}
      className="group grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
    >
      <div className="space-y-3">
        <label
          htmlFor={`card-term-${card.id}`}
          className="block text-xs font-bold text-[var(--muted-ink)]"
        >
          Слово или фраза
          <Input
            id={`card-term-${card.id}`}
            value={term}
            maxLength={300}
            onChange={(event) => setTerm(event.target.value)}
            className="mt-1 h-10 rounded-lg font-extrabold text-[var(--ink)]"
          />
        </label>
        <label
          htmlFor={`card-example-${card.id}`}
          className="block text-xs font-bold text-[var(--muted-ink)]"
        >
          Пример
          <Input
            id={`card-example-${card.id}`}
            value={example}
            maxLength={1000}
            onChange={(event) => setExample(event.target.value)}
            placeholder="Необязательно"
            className="mt-1 h-10 rounded-lg text-sm italic text-[var(--ink)]"
          />
        </label>
      </div>
      <div>
        <p className="text-xs font-bold text-[var(--muted-ink)]">
          Переводы или значения
        </p>
        <div className="mt-1 space-y-2">
          {definitions.map((value, index) => (
            <div key={index} className="flex items-center gap-2">
              <label
                htmlFor={`card-definition-${card.id}-${index}`}
                className="sr-only"
              >
                Значение {index + 1}
              </label>
              <Input
                id={`card-definition-${card.id}-${index}`}
                value={value}
                maxLength={300}
                onChange={(event) =>
                  setDefinitions((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index ? event.target.value : item,
                    ),
                  )
                }
                placeholder={index ? `Ещё значение ${index + 1}` : 'Значение 1'}
                className="h-10 rounded-lg text-sm text-[var(--ink)]"
              />
              {definitions.length > 1 && (
                <Button
                  type="button"
                  aria-label={`Удалить значение ${index + 1}`}
                  title="Удалить значение"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() =>
                    setDefinitions((current) =>
                      current.filter((_, itemIndex) => itemIndex !== index),
                    )
                  }
                >
                  <X />
                </Button>
              )}
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          className="mt-2 h-8 px-2 text-xs font-bold text-[var(--brand)]"
          onClick={() => setDefinitions((current) => [...current, ''])}
        >
          <Plus size={14} />
          Добавить значение
        </Button>
        <p className="text-xs leading-5 text-[var(--muted-ink)]">
          В письменном тесте подойдёт любое из заполненных значений.
        </p>
        {definition.length > 600 && (
          <p role="alert" className="mt-1 text-xs font-bold text-red-600">
            Слишком длинный список: {definition.length} из 600 знаков
          </p>
        )}
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[var(--brand)]">
          <Clock3 size={14} />
          Следующий показ: {formatDueRelative(card.dueAt)} ·{' '}
          {formatDueDate(card.dueAt)}
        </p>
      </div>
      <div className="flex items-start gap-1 sm:flex-col">
        <Button
          type="submit"
          aria-label="Сохранить карточку"
          title="Сохранить карточку"
          disabled={
            busy ||
            !dirty ||
            !term.trim() ||
            !definition ||
            definition.length > 600
          }
          size="icon-sm"
          className="bg-[var(--brand)] text-white"
        >
          <Check />
        </Button>
        <Button
          type="button"
          aria-label="В избранное"
          variant="ghost"
          size="icon-sm"
          onClick={onFavorite}
        >
          <Star
            className={card.favorite ? 'fill-[var(--sun)] text-[#b28700]' : ''}
          />
        </Button>
        <Button
          type="button"
          aria-label="Удалить карточку"
          variant="ghost"
          size="icon-sm"
          className="text-red-500"
          onClick={onDelete}
        >
          <Trash2 />
        </Button>
      </div>
      {error && (
        <p
          role="alert"
          className="text-sm font-semibold text-red-600 sm:col-span-3"
        >
          {error}
        </p>
      )}
    </form>
  );
}

function LessonsView({
  data,
  onImport,
  onCreate,
  onDelete,
  onChanged,
}: {
  data: AppData;
  onImport: (lessonId?: string) => void;
  onCreate: () => void;
  onDelete: (lesson: Lesson) => void;
  onChanged: () => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState(data.lessons[0]?.id ?? '');
  const [query, setQuery] = useState('');
  const effectiveSelectedId = data.lessons.some(
    (lesson) => lesson.id === selectedId,
  )
    ? selectedId
    : (data.lessons[0]?.id ?? '');
  const selected = data.lessons.find(
    (lesson) => lesson.id === effectiveSelectedId,
  );
  const cards = data.cards.filter(
    (card) =>
      card.lessonId === effectiveSelectedId &&
      `${card.term} ${card.definition}`
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()),
  );
  const post = async (payload: object) => {
    await api('/api/data', { method: 'POST', body: JSON.stringify(payload) });
    await onChanged();
  };
  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[var(--brand)]">БИБЛИОТЕКА</p>
          <h1 className="mt-1 text-4xl font-black tracking-[-0.05em]">
            Мои уроки
          </h1>
        </div>
        <Button
          onClick={onCreate}
          className="rounded-xl bg-[var(--brand)] text-white"
        >
          <Plus />
          Новый урок
        </Button>
      </div>
      {data.lessons.length ? (
        <div className="grid gap-6 xl:grid-cols-[310px_minmax(0,1fr)]">
          <aside className="space-y-2">
            {data.lessons.map((lesson) => (
              <button
                key={lesson.id}
                onClick={() => setSelectedId(lesson.id)}
                className={`flex w-full items-center gap-3 rounded-[18px] border p-3 text-left transition ${selectedId === lesson.id ? 'border-[var(--ink)] bg-white shadow-[4px_4px_0_var(--ink)]' : 'border-[var(--line)] bg-white/60 hover:bg-white'}`}
              >
                <span
                  className="size-9 shrink-0 rounded-xl"
                  style={{ background: lesson.color }}
                />
                <span className="min-w-0">
                  <b className="block truncate text-sm">{lesson.title}</b>
                  <span className="text-xs text-[var(--muted-ink)]">
                    {lesson.cardCount} карточек
                  </span>
                </span>
                <ChevronRight className="ml-auto" size={17} />
              </button>
            ))}
          </aside>
          <section className="min-w-0 rounded-[26px] border border-[var(--line)] bg-white p-5 sm:p-7">
            {selected && (
              <>
                <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                  <LessonInlineEditor
                    key={selected.id}
                    lesson={selected}
                    onSave={(update) =>
                      post({
                        action: 'updateLesson',
                        lessonId: selected.id,
                        ...update,
                      })
                    }
                  />
                  <div className="flex gap-2">
                    <Button
                      onClick={() => onImport(selected.id)}
                      variant="outline"
                      className="rounded-xl"
                    >
                      <Plus />
                      Добавить
                    </Button>
                    <Button
                      aria-label="Удалить урок"
                      variant="ghost"
                      size="icon"
                      onClick={() => onDelete(selected)}
                      className="rounded-xl text-red-600"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                <label className="mb-5 flex h-11 items-center gap-3 rounded-xl bg-[var(--canvas)] px-4 text-sm text-[var(--muted-ink)]">
                  <Search size={17} />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className="w-full bg-transparent outline-none"
                    placeholder="Поиск внутри урока"
                  />
                </label>
                {cards.length ? (
                  <div className="divide-y divide-[var(--line)]">
                    {cards.map((card) => (
                      <CardInlineEditor
                        key={card.id}
                        card={card}
                        onSave={(update) =>
                          post({
                            action: 'updateCard',
                            cardId: card.id,
                            ...update,
                          })
                        }
                        onFavorite={() =>
                          post({
                            action: 'toggleFavorite',
                            cardId: card.id,
                            favorite: !card.favorite,
                          })
                        }
                        onDelete={() =>
                          post({ action: 'deleteCard', cardId: card.id })
                        }
                      />
                    ))}
                  </div>
                ) : (
                  <div className="py-12 text-center text-sm text-[var(--muted-ink)]">
                    Ничего не найдено. Добавьте карточки или измените запрос.
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      ) : (
        <EmptyLessons onCreate={onCreate} />
      )}
      <SharedLessonsLibrary
        data={data}
        onCopy={async (lessonId) => {
          const result = await api<{ id: string; imported: number }>(
            '/api/data',
            {
              method: 'POST',
              body: JSON.stringify({ action: 'copyLesson', lessonId }),
            },
          );
          setSelectedId(result.id);
          await onChanged();
          return result.imported;
        }}
      />
    </div>
  );
}

function SharedLessonsLibrary({
  data,
  onCopy,
}: {
  data: AppData;
  onCopy: (lessonId: string) => Promise<number>;
}) {
  const [query, setQuery] = useState('');
  const [copyingId, setCopyingId] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const normalizedQuery = query.trim().toLocaleLowerCase('ru-RU');
  const visibleLessons = data.sharedLessons.filter((lesson) => {
    if (!normalizedQuery) return true;
    const cards = data.sharedCards.filter(
      (card) => card.lessonId === lesson.id,
    );
    return `${lesson.title} ${lesson.description} ${lesson.ownerName} ${lesson.sourceLanguage} ${lesson.targetLanguage} ${cards.map((card) => `${card.term} ${card.definition}`).join(' ')}`
      .toLocaleLowerCase('ru-RU')
      .includes(normalizedQuery);
  });
  const copyLesson = async (lessonId: string) => {
    setCopyingId(lessonId);
    try {
      await onCopy(lessonId);
      setCopiedId(lessonId);
    } finally {
      setCopyingId('');
    }
  };
  return (
    <section className="mt-14 border-t-2 border-[var(--ink)] pt-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[var(--brand)]">
            ОБЩАЯ БИБЛИОТЕКА
          </p>
          <h2 className="mt-1 text-3xl font-black tracking-[-0.045em]">
            Уроки сообщества
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted-ink)]">
            Все уроки RenMember доступны для просмотра. Добавьте понравившийся
            урок себе — у вас появится собственная копия с отдельным прогрессом.
          </p>
        </div>
        <label className="flex h-11 w-full max-w-sm items-center gap-3 rounded-xl bg-white px-4 text-sm text-[var(--muted-ink)]">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full bg-transparent outline-none"
            placeholder="Найти общий урок или слово"
          />
        </label>
      </div>
      {visibleLessons.length ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleLessons.map((lesson) => {
            const previewCards = data.sharedCards
              .filter((card) => card.lessonId === lesson.id)
              .slice(0, 3);
            const copied = copiedId === lesson.id;
            return (
              <article
                key={lesson.id}
                className="flex min-h-80 flex-col rounded-[22px] border border-[var(--line)] bg-white p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className="grid size-11 shrink-0 place-items-center rounded-2xl"
                    style={{ background: lesson.color }}
                  >
                    <Layers3 size={20} />
                  </span>
                  <Badge variant="outline" className="rounded-full">
                    {lesson.cardCount} карточек
                  </Badge>
                </div>
                <h3 className="mt-5 text-xl font-black tracking-tight">
                  {lesson.title}
                </h3>
                <p className="mt-1 text-xs font-bold text-[var(--brand)]">
                  Автор: {lesson.ownerName}
                </p>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-[var(--muted-ink)]">
                  {lesson.description ||
                    `${lesson.sourceLanguage} → ${lesson.targetLanguage}`}
                </p>
                <div className="my-5 space-y-2 rounded-xl bg-[var(--canvas)] p-3">
                  {previewCards.length ? (
                    previewCards.map((card) => (
                      <div
                        key={card.id}
                        className="grid grid-cols-2 gap-2 text-xs"
                      >
                        <b className="truncate">{card.term}</b>
                        <span className="truncate text-[var(--muted-ink)]">
                          {formatDefinitions(card.definition)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[var(--muted-ink)]">
                      В уроке пока нет карточек
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  disabled={Boolean(copyingId) || copied}
                  onClick={() => void copyLesson(lesson.id)}
                  className={`mt-auto w-full rounded-xl ${copied ? 'bg-green-700 text-white' : 'bg-[var(--ink)] text-white'}`}
                >
                  {copied ? (
                    <>
                      <Check /> Добавлен в мои уроки
                    </>
                  ) : copyingId === lesson.id ? (
                    'Добавляем…'
                  ) : (
                    <>
                      <Plus /> Добавить себе
                    </>
                  )}
                </Button>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 rounded-[24px] border-2 border-dashed border-[var(--line)] bg-white/50 px-6 py-10 text-center">
          <Layers3 className="mx-auto mb-3 text-[var(--brand)]" />
          <b>{query ? 'Ничего не найдено' : 'Новых общих уроков пока нет'}</b>
          <p className="mt-2 text-sm text-[var(--muted-ink)]">
            {query
              ? 'Попробуйте другой запрос.'
              : 'Ваши уроки уже доступны другим пользователям RenMember.'}
          </p>
        </div>
      )}
    </section>
  );
}

function ProgressView({ data, now }: { data: AppData; now: number }) {
  const mastered = data.cards.filter((card) => card.box >= 4).length;
  const learning = data.cards.filter(
    (card) => card.reviewCount > 0 && card.box < 4,
  ).length;
  const accuracy = data.activity.length
    ? Math.round(
        (data.activity.filter((item) => item.grade >= 2).length /
          data.activity.length) *
          100,
      )
    : 0;
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now - (6 - index) * 86400000);
    date.setHours(0, 0, 0, 0);
    const next = date.getTime() + 86400000;
    return {
      label: new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(
        date,
      ),
      value: data.activity.filter(
        (item) => item.createdAt >= date.getTime() && item.createdAt < next,
      ).length,
    };
  });
  const max = Math.max(1, ...days.map((day) => day.value));
  return (
    <div>
      <p className="text-sm font-bold text-[var(--brand)]">АНАЛИТИКА</p>
      <h1 className="mt-1 text-4xl font-black tracking-[-0.05em]">
        Ваш прогресс
      </h1>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          icon={Layers3}
          value={data.cards.length}
          label="Всего карточек"
          color="#a9dcff"
        />
        <Stat
          icon={BrainCircuit}
          value={learning}
          label="Сейчас учите"
          color="#f7df64"
        />
        <Stat
          icon={Trophy}
          value={mastered}
          label="Уже освоено"
          color="#bce8c5"
        />
        <Stat
          icon={Target}
          value={`${accuracy}%`}
          label="Точность ответов"
          color="#ffcbd2"
        />
      </div>
      <section className="mt-6 rounded-[26px] border border-[var(--line)] bg-white p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-[var(--muted-ink)]">
              ПОСЛЕДНИЕ 7 ДНЕЙ
            </p>
            <h2 className="mt-1 text-2xl font-black">Повторения</h2>
          </div>
          <BarChart3 className="text-[var(--brand)]" />
        </div>
        <div className="mt-9 grid h-52 grid-cols-7 items-end gap-2 sm:gap-5">
          {days.map((day) => (
            <div
              key={day.label}
              className="flex h-full flex-col justify-end gap-2 text-center"
            >
              <span className="text-xs font-black">{day.value || ''}</span>
              <div
                className="min-h-1 rounded-t-xl bg-[var(--brand)] transition-all"
                style={{ height: `${Math.max(4, (day.value / max) * 100)}%` }}
              />
              <span className="text-xs text-[var(--muted-ink)]">
                {day.label}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-[26px] bg-[var(--ink)] p-7 text-white">
          <Flame className="text-[var(--sun)]" />
          <h2 className="mt-5 text-2xl font-black">
            Возвращайтесь каждый день
          </h2>
          <p className="mt-2 leading-7 text-white/60">
            Короткие регулярные сессии надёжнее одного большого занятия.
            RenMember сам поднимает карточку перед тем, как она начнёт
            забываться.
          </p>
        </div>
        <div className="rounded-[26px] border-2 border-[var(--ink)] bg-[var(--sun)] p-7">
          <Clock3 />
          <h2 className="mt-5 text-2xl font-black">Интервалы уже работают</h2>
          <p className="mt-2 leading-7 text-[var(--muted-ink)]">
            После каждого ответа срок следующего показа меняется: от десяти
            минут до нескольких недель. Чем ближе срок или чем дольше он
            просрочен, тем раньше карточка появится в следующей тренировке.
            Точная дата видна после ответа, в итогах занятия и рядом с карточкой
            внутри урока.
          </p>
        </div>
      </section>
    </div>
  );
}

function Stat({
  icon: Icon,
  value,
  label,
  color,
}: {
  icon: typeof Trophy;
  value: string | number;
  label: string;
  color: string;
}) {
  return (
    <div className="rounded-[22px] border border-[var(--line)] bg-white p-5">
      <span
        className="grid size-10 place-items-center rounded-xl"
        style={{ background: color }}
      >
        <Icon size={19} />
      </span>
      <b className="mt-5 block text-3xl font-black tracking-tight">{value}</b>
      <span className="text-sm text-[var(--muted-ink)]">{label}</span>
    </div>
  );
}

function CreateLessonDialog({
  open,
  setOpen,
  onCreated,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  onCreated: (lessonId: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [color, setColor] = useState(palette[0]);
  const [error, setError] = useState('');
  const submit = async (event: {
    preventDefault: () => void;
    currentTarget: HTMLFormElement;
  }) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const result = await api<{ id: string }>('/api/data', {
        method: 'POST',
        body: JSON.stringify({
          action: 'createLesson',
          title: form.get('title'),
          description: form.get('description'),
          sourceLanguage: form.get('sourceLanguage'),
          targetLanguage: form.get('targetLanguage'),
          color,
        }),
      });
      formElement.reset();
      await onCreated(result.id);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Не удалось создать урок',
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg rounded-[24px] p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black tracking-tight">
            Новый урок
          </DialogTitle>
          <DialogDescription>
            Дайте теме понятное название — карточки можно добавить сразу после
            создания.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <label htmlFor="lesson-title" className="field-label">
            Название
            <Input
              id="lesson-title"
              name="title"
              required
              placeholder="Например, Путешествия"
              className="mt-2 h-11 rounded-xl"
            />
          </label>
          <label htmlFor="lesson-description" className="field-label">
            Описание
            <Textarea
              id="lesson-description"
              name="description"
              placeholder="Что вы хотите запомнить в этом уроке?"
              className="mt-2 rounded-xl"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label htmlFor="lesson-source-language" className="field-label">
              Слова на языке
              <Input
                id="lesson-source-language"
                name="sourceLanguage"
                defaultValue="English"
                className="mt-2 h-11 rounded-xl"
              />
            </label>
            <label htmlFor="lesson-target-language" className="field-label">
              Значения на языке
              <Input
                id="lesson-target-language"
                name="targetLanguage"
                defaultValue="Русский"
                className="mt-2 h-11 rounded-xl"
              />
            </label>
          </div>
          <fieldset>
            <legend className="field-label mb-2">Цвет урока</legend>
            <div className="flex gap-2">
              {palette.map((item) => (
                <button
                  aria-label={`Цвет ${item}`}
                  type="button"
                  key={item}
                  onClick={() => setColor(item)}
                  className={`size-9 rounded-xl border-2 ${color === item ? 'border-[var(--ink)] scale-110' : 'border-transparent'}`}
                  style={{ background: item }}
                />
              ))}
            </div>
          </fieldset>
          <p className="rounded-xl bg-[#fff5c7] px-4 py-3 text-sm leading-6 text-[var(--muted-ink)]">
            Урок и его карточки будут видны всем пользователям RenMember в общей
            библиотеке. Не добавляйте личные или конфиденциальные данные.
          </p>
          {error && (
            <p className="text-sm font-semibold text-red-600">{error}</p>
          )}
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              disabled={busy}
              className="bg-[var(--brand)] text-white"
            >
              {busy ? 'Создаём…' : 'Создать урок'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ImportDialog({
  open,
  setOpen,
  lessons,
  fixedLessonId,
  onImported,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  lessons: Lesson[];
  fixedLessonId?: string | null;
  onImported: (count: number) => Promise<void>;
}) {
  const [lessonId, setLessonId] = useState(lessons[0]?.id ?? '');
  const [tab, setTab] = useState('paste');
  const [raw, setRaw] = useState('');
  const [manual, setManual] = useState<Pair[]>([
    { term: '', definition: '' },
    { term: '', definition: '' },
    { term: '', definition: '' },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const fixedLesson = lessons.find((lesson) => lesson.id === fixedLessonId);
  const effectiveLessonId =
    fixedLesson?.id ??
    (lessons.some((lesson) => lesson.id === lessonId)
      ? lessonId
      : (lessons[0]?.id ?? ''));
  const pairs = (
    tab === 'manual'
      ? manual.filter((pair) => pair.term.trim() && pair.definition.trim())
      : parsePairs(raw)
  ).map((pair) => ({
    ...pair,
    definition: joinDefinitions(splitDefinitions(pair.definition)),
  }));
  const submit = async () => {
    if (!effectiveLessonId) return setError('Сначала создайте урок');
    if (!pairs.length)
      return setError('Добавьте хотя бы одну заполненную пару');
    setBusy(true);
    setError('');
    try {
      const result = await api<{ imported: number }>('/api/data', {
        method: 'POST',
        body: JSON.stringify({
          action: 'importCards',
          lessonId: effectiveLessonId,
          cards: pairs,
        }),
      });
      setRaw('');
      setManual([
        { term: '', definition: '' },
        { term: '', definition: '' },
        { term: '', definition: '' },
      ]);
      await onImported(result.imported);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Не удалось импортировать',
      );
    } finally {
      setBusy(false);
    }
  };
  const readFile = async (file?: File) => {
    if (!file) return;
    setRaw(await file.text());
    setTab('file');
  };
  const dictate = () => {
    const SpeechRecognition =
      (
        window as unknown as {
          SpeechRecognition?: new () => {
            lang: string;
            continuous: boolean;
            onresult: (event: {
              results: {
                [index: number]: { [index: number]: { transcript: string } };
              };
            }) => void;
            start: () => void;
          };
          webkitSpeechRecognition?: new () => {
            lang: string;
            continuous: boolean;
            onresult: (event: {
              results: {
                [index: number]: { [index: number]: { transcript: string } };
              };
            }) => void;
            start: () => void;
          };
        }
      ).SpeechRecognition ??
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => {
            lang: string;
            continuous: boolean;
            onresult: (event: {
              results: {
                [index: number]: { [index: number]: { transcript: string } };
              };
            }) => void;
            start: () => void;
          };
        }
      ).webkitSpeechRecognition;
    if (!SpeechRecognition)
      return setError('В этом браузере голосовой ввод недоступен');
    const recognition = new SpeechRecognition();
    recognition.lang = 'ru-RU';
    recognition.continuous = false;
    recognition.onresult = (event) =>
      setRaw(
        (value) =>
          `${value}${value ? '\n' : ''}${event.results[0][0].transcript}`,
      );
    recognition.start();
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[24px] p-6 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black tracking-tight">
            Добавить слова и фразы
          </DialogTitle>
          <DialogDescription>
            Можно вводить вручную, вставить столбцы из таблицы, перетащить файл
            или надиктовать текст.
          </DialogDescription>
        </DialogHeader>
        {lessons.length ? (
          <>
            {fixedLesson ? (
              <div className="flex items-center gap-3 rounded-xl bg-[var(--canvas)] px-4 py-3">
                <span
                  className="size-8 shrink-0 rounded-lg"
                  style={{ background: fixedLesson.color }}
                />
                <div>
                  <p className="text-xs text-[var(--muted-ink)]">
                    Добавляем в выбранный урок
                  </p>
                  <p className="font-black">{fixedLesson.title}</p>
                </div>
              </div>
            ) : (
              <label className="field-label" htmlFor="import-lesson">
                Добавить в урок
                <NativeSelect
                  id="import-lesson"
                  value={effectiveLessonId}
                  onChange={(event) => setLessonId(event.target.value)}
                  className="mt-2 w-full [&>select]:h-11 [&>select]:rounded-xl"
                >
                  {lessons.map((lesson) => (
                    <NativeSelectOption key={lesson.id} value={lesson.id}>
                      {lesson.title}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
            )}
            <Tabs
              value={tab}
              onValueChange={(value) => setTab(String(value))}
              className="mt-2"
            >
              <TabsList className="h-auto w-full flex-wrap justify-start rounded-xl bg-[var(--canvas)] p-1">
                <TabsTrigger value="paste" className="min-h-9 px-3">
                  Вставить текст
                </TabsTrigger>
                <TabsTrigger value="manual" className="min-h-9 px-3">
                  Вручную
                </TabsTrigger>
                <TabsTrigger value="file" className="min-h-9 px-3">
                  Файл
                </TabsTrigger>
              </TabsList>
              <TabsContent value="paste" className="pt-4">
                <Textarea
                  value={raw}
                  onChange={(event) => setRaw(event.target.value)}
                  rows={9}
                  className="min-h-52 rounded-xl font-mono text-sm"
                  placeholder={
                    'hello — привет\nto get - получать / становиться / добираться\n\nТакже подходят Tab, дефис с пробелами, ;, =, → и пары на соседних строках.'
                  }
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={async () => {
                      try {
                        setRaw(await navigator.clipboard.readText());
                      } catch {
                        setError('Не удалось прочитать буфер обмена');
                      }
                    }}
                  >
                    <FileSpreadsheet />
                    Из буфера
                  </Button>
                  <Button variant="outline" onClick={dictate}>
                    <Mic />
                    Надиктовать
                  </Button>
                </div>
              </TabsContent>
              <TabsContent value="manual" className="pt-4">
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {manual.map((pair, index) => (
                    <div
                      key={index}
                      className="grid grid-cols-[1fr_1fr_auto] gap-2"
                    >
                      <Input
                        aria-label={`Слово ${index + 1}`}
                        value={pair.term}
                        onChange={(event) =>
                          setManual((rows) =>
                            rows.map((row, rowIndex) =>
                              rowIndex === index
                                ? { ...row, term: event.target.value }
                                : row,
                            ),
                          )
                        }
                        placeholder="Слово или фраза"
                        className="h-11 rounded-xl"
                      />
                      <Input
                        aria-label={`Значение ${index + 1}`}
                        value={pair.definition}
                        onChange={(event) =>
                          setManual((rows) =>
                            rows.map((row, rowIndex) =>
                              rowIndex === index
                                ? { ...row, definition: event.target.value }
                                : row,
                            ),
                          )
                        }
                        placeholder="Значения через /"
                        className="h-11 rounded-xl"
                      />
                      <Button
                        aria-label="Удалить строку"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setManual((rows) =>
                            rows.filter((_, rowIndex) => rowIndex !== index),
                          )
                        }
                      >
                        <X />
                      </Button>
                    </div>
                  ))}
                </div>
                <Button
                  variant="outline"
                  className="mt-3"
                  onClick={() =>
                    setManual((rows) => [...rows, { term: '', definition: '' }])
                  }
                >
                  <Plus />
                  Ещё строка
                </Button>
              </TabsContent>
              <TabsContent value="file" className="pt-4">
                <button
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    void readFile(event.dataTransfer.files[0]);
                  }}
                  className="grid min-h-52 w-full place-items-center rounded-[20px] border-2 border-dashed border-[var(--line)] bg-[var(--canvas)] p-8 text-center"
                >
                  <span>
                    <Upload
                      className="mx-auto mb-4 text-[var(--brand)]"
                      size={30}
                    />
                    <b className="block">Выберите или перетащите файл</b>
                    <span className="mt-2 block text-sm text-[var(--muted-ink)]">
                      CSV, TSV, TXT или JSON — до 500 карточек за раз
                    </span>
                  </span>
                </button>
                <input
                  ref={fileRef}
                  className="hidden"
                  type="file"
                  accept=".csv,.tsv,.txt,.json,text/plain,application/json"
                  onChange={(event) => void readFile(event.target.files?.[0])}
                />
                {raw && (
                  <div className="mt-3 rounded-xl bg-[#ecf8ef] px-4 py-3 text-sm font-semibold text-[#28733c]">
                    <Check className="mr-2 inline" size={16} />
                    Файл прочитан. Найдено пар: {parsePairs(raw).length}
                  </div>
                )}
              </TabsContent>
            </Tabs>
            <p className="text-sm leading-6 text-[var(--muted-ink)]">
              Несколько значений одной карточки разделяйте косой чертой —
              например: <b>to get - получать / становиться / добираться</b>.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--canvas)] px-4 py-3">
              <span className="text-sm text-[var(--muted-ink)]">
                Распознано карточек:{' '}
                <b className="text-[var(--ink)]">{pairs.length}</b>
              </span>
              <span className="flex gap-3 text-xs text-[var(--muted-ink)]">
                <span className="flex items-center gap-1">
                  <FileSpreadsheet size={14} />
                  CSV/Excel
                </span>
                <span className="flex items-center gap-1">
                  <FileJson size={14} />
                  JSON
                </span>
              </span>
            </div>
            {error && (
              <p role="alert" className="text-sm font-semibold text-red-600">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Отмена
              </Button>
              <Button
                disabled={busy || !pairs.length}
                onClick={submit}
                className="bg-[var(--brand)] text-white"
              >
                {busy ? 'Добавляем…' : `Добавить ${pairs.length || ''}`}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <div className="rounded-[20px] border-2 border-dashed border-[var(--line)] p-10 text-center">
            <FolderPlus className="mx-auto mb-4 text-[var(--brand)]" />
            <b>Сначала создайте урок</b>
            <p className="mt-2 text-sm text-[var(--muted-ink)]">
              Закройте это окно и нажмите «Новый урок».
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function TrainingCardPicker({
  open,
  onOpenChange,
  cards,
  selectedCardIds,
  lessonTitle,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cards: Card[];
  selectedCardIds: string[];
  lessonTitle: string;
  onApply: (ids: string[]) => void;
}) {
  const [search, setSearch] = useState('');
  const [draftCardIds, setDraftCardIds] = useState<string[]>(() => {
    const availableIds = new Set(cards.map((card) => card.id));
    return selectedCardIds.length
      ? selectedCardIds.filter((id) => availableIds.has(id))
      : cards.map((card) => card.id);
  });
  const visibleCards = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('ru-RU');
    if (!query) return cards;
    return cards.filter((card) =>
      `${card.term} ${card.definition}`
        .toLocaleLowerCase('ru-RU')
        .includes(query),
    );
  }, [cards, search]);
  const selectedSet = useMemo(() => new Set(draftCardIds), [draftCardIds]);
  const toggleCard = (cardId: string, checked: boolean) => {
    setDraftCardIds((current) =>
      checked
        ? current.includes(cardId)
          ? current
          : [...current, cardId]
        : current.filter((id) => id !== cardId),
    );
  };
  const apply = () => {
    if (!draftCardIds.length) return;
    onApply(draftCardIds.length === cards.length ? [] : draftCardIds);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-hidden rounded-[24px] p-6 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black tracking-tight">
            Выберите слова для тренировки
          </DialogTitle>
          <DialogDescription>
            {lessonTitle}: отмечено {draftCardIds.length} из {cards.length}
          </DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3">
          <div className="relative">
            <Search
              size={18}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-ink)]"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Найти слово или перевод"
              className="h-11 rounded-xl pl-10"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-[var(--muted-ink)]">
              В тренировку попадут только отмеченные карточки
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDraftCardIds(cards.map((card) => card.id))}
                className="h-9 rounded-lg"
              >
                Выбрать все
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDraftCardIds([])}
                className="h-9 rounded-lg"
              >
                Снять все
              </Button>
            </div>
          </div>
          <div className="max-h-[48vh] space-y-2 overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--canvas)] p-2">
            {visibleCards.map((card) => (
              <label
                key={card.id}
                htmlFor={`training-card-${card.id}`}
                className="flex cursor-pointer items-start gap-3 rounded-xl bg-white p-3 transition hover:bg-[var(--sky)]"
              >
                <Checkbox
                  id={`training-card-${card.id}`}
                  checked={selectedSet.has(card.id)}
                  onCheckedChange={(checked) =>
                    toggleCard(card.id, checked === true)
                  }
                  className="mt-0.5"
                />
                <span className="min-w-0 flex-1">
                  <b className="block break-words">{card.term}</b>
                  <span className="mt-1 block break-words text-sm text-[var(--muted-ink)]">
                    {formatDefinitions(card.definition)}
                  </span>
                </span>
              </label>
            ))}
            {!visibleCards.length && (
              <p className="py-10 text-center text-sm text-[var(--muted-ink)]">
                По этому запросу ничего не найдено
              </p>
            )}
          </div>
        </div>
        <DialogFooter className="mt-5">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Отмена
          </Button>
          <Button
            type="button"
            disabled={!draftCardIds.length}
            onClick={apply}
            className="bg-[var(--brand)] text-white"
          >
            Использовать выбранные: {draftCardIds.length}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TrainingView({
  data,
  onBack,
  onChanged,
  englishVoices,
  listeningSettings,
}: {
  data: AppData;
  onBack: () => void;
  onChanged: () => Promise<void>;
  englishVoices: SpeechSynthesisVoice[];
  listeningSettings: ListeningSettings;
}) {
  const [lessonId, setLessonId] = useState('all');
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [cardPickerOpen, setCardPickerOpen] = useState(false);
  const [direction, setDirection] = useState<'forward' | 'reverse'>('forward');
  const [mode, setMode] = useState<Mode | null>(null);
  const [queue, setQueue] = useState<Card[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [startedAt, setStartedAt] = useState(BOOT_TIME);
  const [score, setScore] = useState(0);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [mistakes, setMistakes] = useState<SessionMistake[]>([]);
  const [scheduledReviews, setScheduledReviews] = useState<number[]>([]);
  const [plannedDueAt, setPlannedDueAt] = useState<number | null>(null);
  const [timedAnswers, setTimedAnswers] = useState(false);
  const [timeLeft, setTimeLeft] = useState(15);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [autoAdvanceRunId, setAutoAdvanceRunId] = useState(0);
  const [grading, setGrading] = useState(false);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const gradeInFlightRef = useRef(false);
  const [matchState, setMatchState] = useState<{
    selected?: string;
    matched: string[];
  }>({ matched: [] });
  const sourceCards = useMemo(
    () =>
      data.cards.filter(
        (card) => lessonId === 'all' || card.lessonId === lessonId,
      ),
    [data.cards, lessonId],
  );
  const trainingCards = useMemo(
    () =>
      selectedCardIds.length
        ? sourceCards.filter((card) => selectedCardIds.includes(card.id))
        : sourceCards,
    [selectedCardIds, sourceCards],
  );
  const activeMode =
    mode === 'smart'
      ? (['choice', 'write', 'cards', 'truefalse', 'listen'] as Mode[])[
          index % 5
        ]
      : mode;
  const activeCard = queue[index];
  useEffect(() => {
    if (
      !timedAnswers ||
      !activeMode ||
      activeMode === 'cards' ||
      activeMode === 'match' ||
      feedback ||
      index >= queue.length
    )
      return;
    let remaining = 15;
    const timer = window.setInterval(() => {
      remaining -= 1;
      setTimeLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
        setFeedback('wrong');
        if (activeCard) setPlannedDueAt(calculateReviewDueAt(activeCard, 0));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCard, activeMode, feedback, index, queue.length, timedAnswers]);
  useEffect(
    () => () => {
      if (autoAdvanceTimerRef.current)
        window.clearTimeout(autoAdvanceTimerRef.current);
    },
    [],
  );
  const start = (selectedMode: Mode) => {
    if (autoAdvanceTimerRef.current)
      window.clearTimeout(autoAdvanceTimerRef.current);
    autoAdvanceTimerRef.current = null;
    const due = [...trainingCards].sort(
      (a, b) =>
        Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)) ||
        a.dueAt - b.dueAt,
    );
    const sessionCards = due.slice(0, selectedMode === 'match' ? 6 : 30);
    setQueue(sessionCards);
    setSessionTotal(sessionCards.length);
    setMode(selectedMode);
    setIndex(0);
    setFlipped(false);
    setAnswer('');
    setFeedback(null);
    setScore(0);
    setMistakes([]);
    setScheduledReviews([]);
    setPlannedDueAt(null);
    setStartedAt(clockNow());
    setTimeLeft(15);
    setAutoAdvanceRunId(0);
    setGrading(false);
    gradeInFlightRef.current = false;
    setMatchState({ matched: [] });
  };
  if (!mode)
    return (
      <div>
        <button
          onClick={onBack}
          className="mb-7 flex items-center gap-2 text-sm font-bold text-[var(--muted-ink)]"
        >
          <ChevronLeft size={18} />
          На главную
        </button>
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-[var(--brand)]">ТРЕНИРОВКА</p>
            <h1 className="mt-1 text-4xl font-black tracking-[-0.05em]">
              Как будем учить?
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <NativeSelect
              value={lessonId}
              onChange={(event) => {
                setLessonId(event.target.value);
                setSelectedCardIds([]);
              }}
              className="[&>select]:h-11 [&>select]:rounded-xl"
            >
              <NativeSelectOption value="all">Все уроки</NativeSelectOption>
              {data.lessons.map((lesson) => (
                <NativeSelectOption key={lesson.id} value={lesson.id}>
                  {lesson.title}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <Button
              type="button"
              variant="outline"
              disabled={!sourceCards.length}
              onClick={() => setCardPickerOpen(true)}
              className="h-11 rounded-xl bg-white px-3"
            >
              <Check size={17} />
              {selectedCardIds.length
                ? `Выбрано: ${trainingCards.length} из ${sourceCards.length}`
                : `Все слова: ${sourceCards.length}`}
            </Button>
            <NativeSelect
              value={direction}
              onChange={(event) =>
                setDirection(event.target.value as 'forward' | 'reverse')
              }
              className="[&>select]:h-11 [&>select]:rounded-xl"
            >
              <NativeSelectOption value="forward">
                Слово → значение
              </NativeSelectOption>
              <NativeSelectOption value="reverse">
                Значение → слово
              </NativeSelectOption>
            </NativeSelect>
            <label
              htmlFor="timed-answers"
              className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-bold"
            >
              <Checkbox
                id="timed-answers"
                checked={timedAnswers}
                onCheckedChange={(checked) => setTimedAnswers(checked === true)}
              />
              Ответы на время
            </label>
          </div>
        </div>
        {trainingCards.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {modeDetails.map(({ id, title, text, icon: Icon, color }) => (
              <button
                key={id}
                onClick={() => start(id)}
                className="mode-card min-h-52 rounded-[24px] border-2 border-[var(--ink)] p-5 text-left"
                style={{ background: color }}
              >
                <span className="grid size-12 place-items-center rounded-2xl bg-white/75">
                  <Icon />
                </span>
                <h2 className="mt-8 text-xl font-black tracking-tight">
                  {title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">
                  {text}
                </p>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-[24px] border-2 border-dashed border-[var(--line)] py-16 text-center">
            <BookOpen className="mx-auto mb-4 text-[var(--brand)]" />
            <b>В этом наборе пока нет карточек</b>
            <p className="mt-2 text-sm text-[var(--muted-ink)]">
              Добавьте слова в любой урок и возвращайтесь.
            </p>
          </div>
        )}
        {cardPickerOpen && (
          <TrainingCardPicker
            open
            onOpenChange={setCardPickerOpen}
            cards={sourceCards}
            selectedCardIds={selectedCardIds}
            lessonTitle={
              lessonId === 'all'
                ? 'Все уроки'
                : (data.lessons.find((lesson) => lesson.id === lessonId)
                    ?.title ?? 'Урок')
            }
            onApply={setSelectedCardIds}
          />
        )}
      </div>
    );
  if (!queue.length)
    return (
      <TrainingComplete
        score={score}
        total={sessionTotal}
        mistakes={mistakes}
        nextReviewAt={
          scheduledReviews.length ? Math.min(...scheduledReviews) : null
        }
        onAgain={() => setMode(null)}
        onChanged={onChanged}
      />
    );
  if (mode === 'match')
    return (
      <MatchGame
        cards={queue}
        direction={direction}
        seed={startedAt}
        state={matchState}
        setState={setMatchState}
        onComplete={() => {
          setScore(queue.length);
          setQueue([]);
        }}
      />
    );
  if (index >= queue.length)
    return (
      <TrainingComplete
        score={score}
        total={sessionTotal}
        mistakes={mistakes}
        nextReviewAt={
          scheduledReviews.length ? Math.min(...scheduledReviews) : null
        }
        onAgain={() => setMode(null)}
        onChanged={onChanged}
      />
    );
  const card = queue[index];
  const effectiveMode = activeMode as Mode;
  const definitions = splitDefinitions(card.definition);
  const questionSeed = `${startedAt}:${card.id}:${index}`;
  const questionDefinition = pickDefinition(card.definition, questionSeed);
  const front = direction === 'forward' ? card.term : questionDefinition;
  const acceptedAnswers = direction === 'forward' ? definitions : [card.term];
  const primaryAnswer =
    direction === 'forward' ? questionDefinition : card.term;
  const allAnswersLabel = acceptedAnswers.join(' · ');
  const cardLesson = data.lessons.find((lesson) => lesson.id === card.lessonId);
  const sourceIsEnglish = /(^|\s)(english|англий)/i.test(
    cardLesson?.sourceLanguage ?? '',
  );
  const targetIsEnglish = /(^|\s)(english|англий)/i.test(
    cardLesson?.targetLanguage ?? '',
  );
  const latinShare = (value: string) =>
    (value.match(/[a-z]/gi)?.length ?? 0) /
    Math.max(1, value.match(/[a-zа-яё]/gi)?.length ?? 0);
  const listeningText = sourceIsEnglish
    ? card.term
    : targetIsEnglish
      ? questionDefinition
      : latinShare(card.term) >= latinShare(questionDefinition)
        ? card.term
        : questionDefinition;
  const writtenAnswers =
    effectiveMode === 'listen' ? [listeningText] : acceptedAnswers;
  const writtenTarget =
    effectiveMode === 'listen' ? listeningText : allAnswersLabel;
  const wrongOptions = data.cards
    .filter((item) => item.id !== card.id)
    .map((item, optionIndex) =>
      direction === 'forward'
        ? pickDefinition(
            item.definition,
            `${questionSeed}:option:${optionIndex}:${item.id}`,
          )
        : item.term,
    )
    .filter(Boolean);
  const options = [
    ...new Set([
      primaryAnswer,
      ...wrongOptions.slice(
        index % Math.max(1, wrongOptions.length),
        (index % Math.max(1, wrongOptions.length)) + 3,
      ),
      ...wrongOptions.slice(0, 3),
    ]),
  ]
    .slice(0, 4)
    .sort(
      (first, second) =>
        stableScore(`${card.id}:${first}`) -
        stableScore(`${card.id}:${second}`),
    );
  let shownPair = primaryAnswer;
  if (effectiveMode === 'truefalse' && wrongOptions.length && index % 2 === 1)
    shownPair = wrongOptions[index % wrongOptions.length];
  const shownPairIsCorrect = isAcceptedAnswer(shownPair, acceptedAnswers);
  const cancelAutoAdvance = () => {
    if (autoAdvanceTimerRef.current)
      window.clearTimeout(autoAdvanceTimerRef.current);
    autoAdvanceTimerRef.current = null;
    setAutoAdvanceRunId(0);
  };
  const grade = async (value: number) => {
    if (gradeInFlightRef.current) return;
    gradeInFlightRef.current = true;
    setGrading(true);
    cancelAutoAdvance();
    try {
      const result = await api<{ dueAt: number }>('/api/data', {
        method: 'POST',
        body: JSON.stringify({
          action: 'review',
          cardId: card.id,
          grade: value,
          mode: effectiveMode,
          responseMs: clockNow() - startedAt,
        }),
      });
      setScheduledReviews((current) => [...current, result.dueAt]);
      if (value >= 2) setScore((current) => current + 1);
      if (value < 2) {
        const modeTitle =
          modeDetails.find((item) => item.id === effectiveMode)?.title ??
          'Тренировка';
        setMistakes((current) => [
          ...current,
          {
            id: `${card.id}:${index}`,
            prompt:
              effectiveMode === 'truefalse'
                ? `${front} → ${shownPair}`
                : effectiveMode === 'listen'
                  ? 'Прослушанная фраза'
                  : front,
            given:
              answer.trim() ||
              (effectiveMode === 'cards'
                ? value === 0
                  ? 'Не помню'
                  : 'Трудно'
                : 'Нет ответа'),
            correct:
              effectiveMode === 'truefalse'
                ? shownPairIsCorrect
                  ? 'Да'
                  : 'Нет'
                : writtenTarget,
            mode: modeTitle,
          },
        ]);
      }
      setIndex((current) => current + 1);
      setFlipped(false);
      setAnswer('');
      setFeedback(null);
      setStartedAt(clockNow());
      setTimeLeft(15);
      setPlannedDueAt(null);
    } finally {
      gradeInFlightRef.current = false;
      setGrading(false);
    }
  };
  const showFeedback = (
    result: 'correct' | 'wrong',
    shouldAutoAdvance = autoAdvance,
  ) => {
    if (autoAdvanceTimerRef.current)
      window.clearTimeout(autoAdvanceTimerRef.current);
    autoAdvanceTimerRef.current = null;
    setFeedback(result);
    setPlannedDueAt(calculateReviewDueAt(card, result === 'correct' ? 2 : 0));
    if (!shouldAutoAdvance) {
      setAutoAdvanceRunId(0);
      return;
    }
    setAutoAdvanceRunId((current) => current + 1);
    autoAdvanceTimerRef.current = window.setTimeout(() => {
      autoAdvanceTimerRef.current = null;
      void grade(result === 'correct' ? 2 : 0);
    }, 3000);
  };
  const checkWritten = () => {
    const correct = isAcceptedAnswer(answer, writtenAnswers);
    showFeedback(correct ? 'correct' : 'wrong');
  };
  const choose = (value: string, truth?: boolean) => {
    const correct =
      truth === undefined
        ? isAcceptedAnswer(value, acceptedAnswers)
        : truth === isAcceptedAnswer(value, acceptedAnswers);
    setAnswer(truth === undefined ? value : truth ? 'Да' : 'Нет');
    showFeedback(correct ? 'correct' : 'wrong');
  };
  const speak = (rate = 0.9) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(listeningText);
    const chosenVoice = pickEnglishVoice(
      englishVoices,
      listeningSettings.accent,
      listeningSettings.voiceUri,
    );
    if (chosenVoice) utterance.voice = chosenVoice;
    utterance.lang = chosenVoice?.lang ?? listeningSettings.accent;
    utterance.rate = rate;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  };
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-7 flex items-center gap-4">
        <button
          onClick={() => {
            cancelAutoAdvance();
            setMode(null);
          }}
          aria-label="Закончить тренировку"
          className="grid size-10 place-items-center rounded-full bg-white"
        >
          <X size={19} />
        </button>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white">
          <div
            className="h-full bg-[var(--brand)] transition-all"
            style={{ width: `${(index / queue.length) * 100}%` }}
          />
        </div>
        <span className="text-sm font-black">
          {index + 1} / {queue.length}
        </span>
        {mode === 'sprint' && (
          <Badge className="bg-[var(--sun)] text-[var(--ink)]">
            Серия {score}
          </Badge>
        )}
        {timedAnswers && effectiveMode !== 'cards' && (
          <Badge
            className={
              timeLeft <= 5
                ? 'bg-red-600 text-white'
                : 'bg-[var(--sun)] text-[var(--ink)]'
            }
          >
            <Timer size={14} />
            {timeLeft} сек
          </Badge>
        )}
      </div>
      <section className="study-surface min-h-[470px] rounded-[32px] border-2 border-[var(--ink)] bg-white p-6 shadow-[8px_8px_0_var(--ink)] sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant="outline" className="rounded-full">
            {modeDetails.find((item) => item.id === effectiveMode)?.title}
          </Badge>
          <div className="flex items-center gap-3">
            {effectiveMode !== 'cards' && (
              <label
                htmlFor={`auto-advance-${card.id}`}
                className="flex cursor-pointer items-center gap-2 rounded-full bg-[var(--canvas)] px-3 py-2 text-xs font-bold"
              >
                <Checkbox
                  id={`auto-advance-${card.id}`}
                  checked={autoAdvance}
                  disabled={grading}
                  onCheckedChange={(checked) => {
                    const enabled = checked === true;
                    setAutoAdvance(enabled);
                    if (!enabled) cancelAutoAdvance();
                    else if (feedback) showFeedback(feedback, true);
                  }}
                />
                Автопереход к следующему вопросу
              </label>
            )}
            {card.favorite && (
              <Star className="fill-[var(--sun)] text-[#b28700]" size={20} />
            )}
          </div>
        </div>
        {effectiveMode === 'cards' && (
          <button
            className={`flip-card mt-8 flex min-h-72 w-full items-center justify-center rounded-[24px] p-8 text-center ${flipped ? 'bg-[#e9efff]' : 'bg-[var(--canvas)]'}`}
            onClick={() => setFlipped((value) => !value)}
          >
            <span>
              <span className="block text-3xl font-black tracking-tight sm:text-4xl">
                {flipped ? (
                  direction === 'forward' ? (
                    <span className="grid gap-2">
                      {definitions.map((definition) => (
                        <span key={definition} className="block">
                          {definition}
                        </span>
                      ))}
                    </span>
                  ) : (
                    card.term
                  )
                ) : (
                  front
                )}
              </span>
              {flipped && card.example && (
                <span className="mt-5 block text-base italic text-[var(--muted-ink)]">
                  {card.example}
                </span>
              )}
              <span className="mt-8 block text-sm font-bold text-[var(--brand)]">
                {flipped ? 'Оцените ответ ниже' : 'Нажмите, чтобы перевернуть'}
              </span>
            </span>
          </button>
        )}
        {(effectiveMode === 'write' || effectiveMode === 'listen') && (
          <div className="mt-10 text-center">
            {effectiveMode === 'listen' ? (
              <>
                <button
                  onClick={() => speak()}
                  aria-label="Воспроизвести английское произношение"
                  className="mx-auto grid size-24 place-items-center rounded-full bg-[var(--brand)] text-white shadow-[0_7px_0_#153fb8]"
                >
                  <Volume2 size={34} />
                </button>
                <p className="mt-5 text-sm text-[var(--muted-ink)]">
                  Прослушайте английское произношение и напишите услышанное
                </p>
                <div className="mx-auto mt-4 flex max-w-xl flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => speak(0.65)}
                  >
                    <Volume2 size={16} />
                    Медленнее
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm font-bold text-[var(--muted-ink)]">
                  Введите значение
                </p>
                <h2 className="mt-3 text-4xl font-black tracking-tight">
                  {front}
                </h2>
              </>
            )}
            <Input
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              onKeyDown={(event) =>
                event.key === 'Enter' &&
                (feedback
                  ? void grade(feedback === 'correct' ? 2 : 0)
                  : checkWritten())
              }
              className="mx-auto mt-8 h-14 max-w-lg rounded-2xl text-center text-lg font-bold"
              placeholder="Ваш ответ"
            />
            {!feedback && (
              <Button
                onClick={checkWritten}
                disabled={!answer.trim()}
                className="mt-4 bg-[var(--brand)] text-white"
              >
                Проверить
              </Button>
            )}
          </div>
        )}
        {(effectiveMode === 'choice' || effectiveMode === 'sprint') && (
          <div className="mt-9">
            <p className="text-center text-sm font-bold text-[var(--muted-ink)]">
              Выберите правильное значение
            </p>
            <h2 className="mt-3 text-center text-4xl font-black tracking-tight">
              {front}
            </h2>
            <div className="mt-9 grid gap-3 sm:grid-cols-2">
              {options.map((option, optionIndex) => (
                <button
                  disabled={Boolean(feedback)}
                  onClick={() => choose(option)}
                  key={option}
                  className={`min-h-16 rounded-2xl border-2 p-4 text-left font-bold transition ${feedback && isAcceptedAnswer(option, acceptedAnswers) ? 'border-green-600 bg-green-50' : feedback && option === answer ? 'border-red-500 bg-red-50' : 'border-[var(--line)] hover:border-[var(--brand)]'}`}
                >
                  <span className="mr-3 text-xs text-[var(--muted-ink)]">
                    {optionIndex + 1}
                  </span>
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}
        {effectiveMode === 'truefalse' && (
          <div className="mt-12 text-center">
            <p className="text-3xl font-black">{front}</p>
            <ChevronRight className="mx-auto my-5 text-[var(--muted-ink)]" />
            <p className="text-3xl font-black text-[var(--brand)]">
              {shownPair}
            </p>
            <p className="mt-7 text-sm font-bold text-[var(--muted-ink)]">
              Этот перевод верный?
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <Button
                disabled={Boolean(feedback)}
                variant="outline"
                className="h-12 rounded-xl px-8"
                onClick={() => choose(shownPair, false)}
              >
                <X />
                Нет
              </Button>
              <Button
                disabled={Boolean(feedback)}
                className="h-12 rounded-xl bg-[var(--brand)] px-8 text-white"
                onClick={() => choose(shownPair, true)}
              >
                <Check />
                Да
              </Button>
            </div>
          </div>
        )}
        {feedback && effectiveMode !== 'cards' && (
          <div
            className={`mt-7 rounded-2xl p-4 ${feedback === 'correct' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}
          >
            <b>{feedback === 'correct' ? 'Верно!' : 'Пока нет'}</b>
            {feedback === 'wrong' && (
              <>
                <p className="mt-1 text-sm">
                  Правильный ответ: <strong>{writtenTarget}</strong>
                </p>
                <button
                  type="button"
                  onClick={() => showFeedback('correct')}
                  className="mt-2 text-xs font-bold underline decoration-dotted underline-offset-4"
                >
                  Я ответил правильно
                </button>
              </>
            )}
            {plannedDueAt && (
              <p className="mt-3 flex flex-wrap items-center gap-1.5 text-sm">
                <Clock3 size={16} />
                Следующий показ:
                <strong>{formatDueRelative(plannedDueAt)}</strong>
                <span className="opacity-70">
                  · {formatDueDate(plannedDueAt)}
                </span>
              </p>
            )}
            {autoAdvanceRunId > 0 && (
              <div className="mt-4">
                <div className="h-1.5 overflow-hidden rounded-full bg-black/10">
                  <div
                    key={autoAdvanceRunId}
                    className="auto-advance-fill h-full rounded-full bg-[var(--brand)]"
                  />
                </div>
                <p className="mt-2 text-xs font-semibold opacity-75">
                  Следующий вопрос через 3 секунды
                </p>
              </div>
            )}
          </div>
        )}
      </section>
      {effectiveMode === 'cards' && flipped && (
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <RateButton
            title="Не помню"
            detail="через 10 мин"
            color="#ffcbd2"
            onClick={() => grade(0)}
          />
          <RateButton
            title="Трудно"
            detail="завтра"
            color="#ffd5a8"
            onClick={() => grade(1)}
          />
          <RateButton
            title="Помню"
            detail="через 2 дня"
            color="#bce8c5"
            onClick={() => grade(2)}
          />
          <RateButton
            title="Легко"
            detail="через 4 дня"
            color="#a9dcff"
            onClick={() => grade(3)}
          />
        </div>
      )}
      {feedback && effectiveMode !== 'cards' && (
        <Button
          disabled={grading}
          onClick={() => void grade(feedback === 'correct' ? 2 : 0)}
          className="mt-6 h-12 w-full rounded-xl bg-[var(--ink)] text-white"
        >
          {grading ? 'Сохраняем…' : 'Следующая карточка'} <ChevronRight />
        </Button>
      )}
    </div>
  );
}

function RateButton({
  title,
  detail,
  color,
  onClick,
}: {
  title: string;
  detail: string;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="rounded-2xl border-2 border-[var(--ink)] p-3 text-left transition hover:-translate-y-1"
      style={{ background: color }}
    >
      <b className="block">{title}</b>
      <span className="text-xs text-[var(--muted-ink)]">{detail}</span>
    </button>
  );
}

function TrainingComplete({
  score,
  total,
  mistakes,
  nextReviewAt,
  onAgain,
  onChanged,
}: {
  score: number;
  total: number;
  mistakes: SessionMistake[];
  nextReviewAt: number | null;
  onAgain: () => void;
  onChanged: () => Promise<void>;
}) {
  const [showMistakes, setShowMistakes] = useState(false);
  const wrongCount = Math.max(0, total - score);
  useEffect(() => {
    void onChanged();
  }, [onChanged]);
  return (
    <div className="mx-auto max-w-2xl rounded-[32px] border-2 border-[var(--ink)] bg-[var(--sun)] p-6 text-center shadow-[8px_8px_0_var(--ink)] sm:p-9">
      <span className="mx-auto grid size-20 place-items-center rounded-full bg-white">
        <Trophy size={36} />
      </span>
      <h1 className="mt-7 text-4xl font-black tracking-tight">
        Сессия завершена
      </h1>
      <p className="mt-3 text-[var(--muted-ink)]">
        Результаты сохранены, а следующие повторения уже запланированы.
      </p>
      <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4">
          <b className="block text-3xl font-black text-green-700">{score}</b>
          <span className="text-sm font-bold text-[var(--muted-ink)]">
            отвечено верно
          </span>
        </div>
        <div className="rounded-2xl bg-white p-4">
          <b className="block text-3xl font-black text-red-600">{wrongCount}</b>
          <span className="text-sm font-bold text-[var(--muted-ink)]">
            с ошибкой
          </span>
        </div>
      </div>
      {nextReviewAt && (
        <div className="mx-auto mt-4 flex max-w-md items-center justify-center gap-2 rounded-2xl bg-white/75 px-4 py-3 text-sm">
          <Clock3 size={17} className="text-[var(--brand)]" />
          Ближайшее повторение:
          <b>{formatDueRelative(nextReviewAt)}</b>
          <span className="text-[var(--muted-ink)]">
            · {formatDueDate(nextReviewAt)}
          </span>
        </div>
      )}
      {mistakes.length > 0 && (
        <div className="mt-5 text-left">
          <Button
            type="button"
            variant="outline"
            aria-expanded={showMistakes}
            onClick={() => setShowMistakes((visible) => !visible)}
            className="w-full justify-between rounded-xl bg-white"
          >
            Посмотреть ошибки ({mistakes.length})
            <ChevronRight
              className={`transition ${showMistakes ? 'rotate-90' : ''}`}
            />
          </Button>
          {showMistakes && (
            <div className="mt-3 max-h-80 space-y-3 overflow-y-auto rounded-2xl bg-white p-4">
              {mistakes.map((mistake, mistakeIndex) => (
                <article
                  key={mistake.id}
                  className="rounded-xl border border-[var(--line)] p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-black text-[var(--brand)]">
                      {mistakeIndex + 1}. {mistake.mode}
                    </span>
                  </div>
                  <p className="mt-2 font-black">{mistake.prompt}</p>
                  <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-red-800">
                      Ваш ответ: <b>{mistake.given}</b>
                    </p>
                    <p className="rounded-lg bg-green-50 px-3 py-2 text-green-800">
                      Правильно: <b>{mistake.correct}</b>
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
      <Button
        onClick={onAgain}
        className="mt-7 h-12 rounded-xl bg-[var(--brand)] px-7 text-white"
      >
        <Shuffle />
        Выбрать другой режим
      </Button>
    </div>
  );
}

function MatchGame({
  cards,
  direction,
  seed,
  state,
  setState,
  onComplete,
}: {
  cards: Card[];
  direction: 'forward' | 'reverse';
  seed: number;
  state: { selected?: string; matched: string[] };
  setState: (state: { selected?: string; matched: string[] }) => void;
  onComplete: () => void;
}) {
  const items = useMemo(
    () =>
      cards
        .flatMap((card) => {
          const definition = pickDefinition(
            card.definition,
            `${seed}:match:${card.id}`,
          );
          return [
            {
              id: `a:${card.id}`,
              cardId: card.id,
              label: direction === 'forward' ? card.term : definition,
            },
            {
              id: `b:${card.id}`,
              cardId: card.id,
              label: direction === 'forward' ? definition : card.term,
            },
          ];
        })
        .sort(
          (first, second) =>
            stableScore(`${direction}:${first.id}`) -
            stableScore(`${direction}:${second.id}`),
        ),
    [cards, direction, seed],
  );
  const select = (id: string, cardId: string) => {
    if (state.matched.includes(cardId)) return;
    if (!state.selected) return setState({ ...state, selected: id });
    const first = items.find((item) => item.id === state.selected);
    if (first && first.cardId === cardId && first.id[0] !== id[0]) {
      const matched = [...state.matched, cardId];
      setState({ matched });
      if (matched.length === cards.length) window.setTimeout(onComplete, 450);
    } else setState({ ...state, selected: id });
  };
  return (
    <div>
      <button
        onClick={onComplete}
        className="mb-6 flex items-center gap-2 text-sm font-bold text-[var(--muted-ink)]"
      >
        <ChevronLeft />
        Закончить
      </button>
      <div className="mb-7">
        <p className="text-sm font-bold text-[var(--brand)]">СОПОСТАВЛЕНИЕ</p>
        <h1 className="mt-1 text-4xl font-black">Найдите пары</h1>
        <p className="mt-2 text-sm text-[var(--muted-ink)]">
          Найдено {state.matched.length} из {cards.length}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <button
            key={item.id}
            disabled={state.matched.includes(item.cardId)}
            onClick={() => select(item.id, item.cardId)}
            className={`min-h-28 rounded-[20px] border-2 p-4 text-left font-bold transition ${state.matched.includes(item.cardId) ? 'border-green-400 bg-green-50 opacity-35' : state.selected === item.id ? 'border-[var(--brand)] bg-[#e9efff] shadow-[4px_4px_0_var(--brand)]' : 'border-[var(--ink)] bg-white hover:-translate-y-0.5'}`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
