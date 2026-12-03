import {
  CheckCircle2,
  Cloud,
  CloudCog,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Moon,
  RefreshCw,
  Sliders,
  Sun,
  AlertCircle,
} from 'lucide-react';
import { useState } from 'react';
import { bulkPutStudyItems } from '../../lib/db';
import { syncWithSupabase, testSupabaseConnection } from '../../lib/syncAdapter';
import type {
  AppSettings,
  EssayRecord,
  MascotType,
  ReviewLog,
  StudyItem,
} from '../../types/schema';
import { MascotAvatarSVG } from '../shared/StudyMascot';

interface SettingsViewProps {
  settings: AppSettings;
  items: StudyItem[];
  logs: ReviewLog[];
  essays: EssayRecord[];
  onUpdateSettings: (patch: Partial<Omit<AppSettings, 'id'>>) => Promise<void>;
}

export function SettingsView({
  settings,
  items,
  logs,
  essays,
  onUpdateSettings,
}: SettingsViewProps) {
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showSupaKey, setShowSupaKey] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const handleTestSupabase = async () => {
    setSyncBusy(true);
    setSyncMessage(null);
    const res = await testSupabaseConnection(settings.supabaseUrl, settings.supabaseAnonKey);
    setSyncMessage({ ok: res.ok, text: res.message });
    setSyncBusy(false);
  };

  const handleSyncNow = async () => {
    setSyncBusy(true);
    setSyncMessage(null);
    const res = await syncWithSupabase({
      supabaseUrl: settings.supabaseUrl,
      anonKey: settings.supabaseAnonKey,
      localItems: items,
      localLogs: logs,
      localEssays: essays,
      onMergeRemoteItems: async (remoteItems) => {
        await bulkPutStudyItems(remoteItems);
      },
    });
    if (res.ok && res.timestamp) {
      await onUpdateSettings({ lastSyncedAt: res.timestamp });
    }
    setSyncMessage({ ok: res.ok, text: res.message });
    setSyncBusy(false);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-stone-900 dark:text-stone-100">
          Cài Đặt Hệ Thống & Đồng Bộ Đám Mây
        </h1>
        <p className="text-xs text-stone-500">
          Mọi cấu hình và API Key được lưu cục bộ an toàn ngay trên trình duyệt (IndexedDB).
        </p>
      </div>

      {/* Appearance & Defaults */}
      <section className="paper-card space-y-4 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              Giao diện & Tùy chọn hiển thị
            </h2>
            <p className="text-xs text-stone-500">
              Thiết kế tối giản tập trung cao độ, hỗ trợ Sáng / Tối
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              void onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
            }
            className="inline-flex items-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-bold text-stone-800 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
          >
            {settings.theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" />
                Chế độ Sáng
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-stone-600" />
                Chế độ Tối
              </>
            )}
          </button>
        </div>

        <div className="grid gap-3 pt-2 sm:grid-cols-3">
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-stone-200 p-3 text-xs dark:border-stone-800">
            <span className="font-semibold">Hiện Pinyin mặc định</span>
            <input
              type="checkbox"
              checked={settings.showPinyin}
              onChange={(e) => void onUpdateSettings({ showPinyin: e.target.checked })}
              className="h-4 w-4 accent-[#C83E37]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-stone-200 p-3 text-xs dark:border-stone-800">
            <span className="font-semibold">Màu hóa thanh điệu</span>
            <input
              type="checkbox"
              checked={settings.showToneColors}
              onChange={(e) => void onUpdateSettings({ showToneColors: e.target.checked })}
              className="h-4 w-4 accent-[#C83E37]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-stone-200 p-3 text-xs dark:border-stone-800">
            <span className="font-semibold">Hiện âm Hán-Việt</span>
            <input
              type="checkbox"
              checked={settings.showHanViet}
              onChange={(e) => void onUpdateSettings({ showHanViet: e.target.checked })}
              className="h-4 w-4 accent-[#C83E37]"
            />
          </label>
        </div>

        {/* Mascot Companion Picker */}
        <div className="border-t border-stone-100 pt-4 dark:border-stone-800">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              Linh vật đồng hành trong Phòng học
            </h3>
            <p className="text-xs text-stone-500">
              Linh vật SVG chạy 100% offline, thay đổi biểu cảm theo từng lượt ôn tập FSRS của bạn
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                {
                  key: 'cat' as MascotType,
                  title: '🐱 Mèo Cam',
                  desc: 'Mặc định · Dễ thương năng động',
                },
                {
                  key: 'dog' as MascotType,
                  title: '🐶 Cún Corgi',
                  desc: 'Trung thành · Cổ vũ nhiệt tình',
                },
                {
                  key: 'off' as MascotType,
                  title: 'Ẩn linh vật',
                  desc: 'Giao diện tối giản tuyệt đối',
                },
              ] as const
            ).map((opt) => {
              const active = (settings.mascotType ?? 'cat') === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => void onUpdateSettings({ mascotType: opt.key })}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${
                    active
                      ? 'border-[#C83E37] bg-rose-50/50 dark:border-rose-500 dark:bg-rose-950/25'
                      : 'border-stone-200 bg-stone-50/60 hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900/40'
                  }`}
                >
                  {opt.key !== 'off' ? (
                    <MascotAvatarSVG
                      type={opt.key}
                      mood={active ? 'happy' : 'idle'}
                      className="h-12 w-12 shrink-0"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-stone-200/70 text-xs font-bold text-stone-500 dark:bg-stone-800">
                      Tắt
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-stone-900 dark:text-stone-100">
                      {opt.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500">{opt.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* FSRS-5 Algorithm Parameters */}
      <section className="paper-card space-y-5 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Sliders className="h-5 w-5 text-[#C83E37]" />
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              Tham số Thuật toán Lặp lại Ngắt quãng FSRS-5
            </h2>
            <p className="text-xs text-stone-500">
              Tùy chỉnh tỉ lệ ghi nhớ mục tiêu để cân bằng giữa độ chắc kiến thức và số thẻ ôn mỗi
              ngày
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-bold text-stone-700 dark:text-stone-300">
                Tỉ lệ ghi nhớ mục tiêu (Target Retention)
              </span>
              <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-mono font-extrabold text-[#C83E37] dark:bg-rose-950/50 dark:text-rose-400">
                {Math.round(settings.targetRetention * 100)}% ({settings.targetRetention.toFixed(2)})
              </span>
            </div>
            <input
              type="range"
              min={0.8}
              max={0.97}
              step={0.01}
              value={settings.targetRetention}
              onChange={(e) =>
                void onUpdateSettings({ targetRetention: Number(e.target.value) })
              }
              className="w-full accent-[#C83E37]"
            />
            <div className="flex justify-between text-[11px] text-stone-400">
              <span>0.80 (Nhẹ nhàng)</span>
              <span>0.90 (Khuyến nghị tối ưu)</span>
              <span>0.97 (Ôn thi cấp tốc)</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                Giới hạn thẻ mới mỗi ngày
              </label>
              <input
                type="number"
                min={5}
                max={100}
                value={settings.dailyNewLimit}
                onChange={(e) =>
                  void onUpdateSettings({
                    dailyNewLimit: Math.max(5, Math.min(100, Number(e.target.value) || 20)),
                  })
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold dark:border-stone-700 dark:bg-stone-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                Mục tiêu lượt ôn mỗi ngày (Vòng tròn Dashboard)
              </label>
              <input
                type="number"
                min={10}
                max={300}
                value={settings.dailyReviewGoal}
                onChange={(e) =>
                  void onUpdateSettings({
                    dailyReviewGoal: Math.max(10, Math.min(300, Number(e.target.value) || 40)),
                  })
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Google Gemini API Configuration */}
      <section className="paper-card space-y-4 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-amber-600" />
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              Google Gemini API (gemini-3.5-flash-lite)
            </h2>
            <p className="text-xs text-stone-500">
              Dùng cho Xưởng Viết Luận AI, Chấm đặt câu, Tra từ 1 chạm và AI Tự động bổ sung từ vựng
            </p>
          </div>
        </div>

        <div className="relative">
          <input
            type={showGeminiKey ? 'text' : 'password'}
            value={settings.geminiApiKey}
            onChange={(e) => void onUpdateSettings({ geminiApiKey: e.target.value })}
            placeholder="AIzaSy..."
            className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pr-11 pl-3.5 font-mono text-xs text-stone-900 focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          />
          <button
            type="button"
            onClick={() => setShowGeminiKey((v) => !v)}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
            title={showGeminiKey ? 'Ẩn khóa' : 'Hiện khóa'}
          >
            {showGeminiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <p className="text-[11px] text-stone-500">
          Lấy API Key miễn phí tại{' '}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-[#C83E37] underline dark:text-rose-400"
          >
            Google AI Studio
          </a>
          . Khóa chỉ lưu trong IndexedDB của máy bạn và gọi trực tiếp tới máy chủ Google.
        </p>
      </section>

      {/* Supabase Cloud Sync */}
      <section className="paper-card space-y-4 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Đồng bộ Laptop ↔ Điện thoại (Supabase Cloud)
              </h2>
              <p className="text-xs text-stone-500">
                Tùy chọn nâng cao: chạy file{' '}
                <code className="rounded bg-stone-100 px-1 py-0.5 text-[11px] dark:bg-stone-800">
                  /supabase/schema.sql
                </code>{' '}
                trong Supabase SQL Editor rồi dán thông tin dự án tại đây.
              </p>
            </div>
          </div>
          {settings.lastSyncedAt && (
            <span className="shrink-0 text-[11px] text-stone-500">
              Đồng bộ gần nhất: {new Date(settings.lastSyncedAt).toLocaleString('vi-VN')}
            </span>
          )}
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
              Supabase Project URL
            </label>
            <input
              type="url"
              value={settings.supabaseUrl}
              onChange={(e) => void onUpdateSettings({ supabaseUrl: e.target.value })}
              placeholder="https://your-project-id.supabase.co"
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 font-mono text-xs focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
              Supabase Publishable Key (<code>sb_publishable_...</code>) hoặc Anon Key cũ
            </label>
            <div className="relative">
              <input
                type={showSupaKey ? 'text' : 'password'}
                value={settings.supabaseAnonKey}
                onChange={(e) => void onUpdateSettings({ supabaseAnonKey: e.target.value })}
                placeholder="sb_publishable_... hoặc eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full rounded-xl border border-stone-300 bg-white py-2 pr-10 pl-3.5 font-mono text-xs focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-900"
              />
              <button
                type="button"
                onClick={() => setShowSupaKey((v) => !v)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-stone-400 hover:text-stone-700"
              >
                {showSupaKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        {syncMessage && (
          <div
            className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold ${
              syncMessage.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300'
            }`}
          >
            {syncMessage.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{syncMessage.text}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={syncBusy}
            onClick={() => void handleTestSupabase()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
          >
            <CloudCog className="h-4 w-4" />
            Kiểm tra kết nối
          </button>

          <button
            type="button"
            disabled={syncBusy || !settings.supabaseUrl || !settings.supabaseAnonKey}
            onClick={() => void handleSyncNow()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {syncBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Đồng bộ hai chiều ngay
          </button>
        </div>
      </section>
    </div>
  );
}
