import fs from 'fs';
import path from 'path';
import { supabaseAdmin } from '@/lib/supabase/admin';

export type LocalSettings = {
  businessName?: string;
  wifiName?: string;
  branding?: {
    businessName?: string;
    portalHeading?: string;
    welcomeMessage?: string;
    logoUrl?: string;
    primaryColor?: string;
    secondaryColor?: string;
    ssid?: string;
    helpText?: string;
    terms?: string;
    supportPhone?: string;
    look?: string;
  };
  announcement?: {
    message?: string;
    days?: number;
    savedAt?: string;
  };
  whatsappRequestNumber?: string;
  whatsappGroupLink?: string;
};

const filePath = path.join(process.cwd(), 'data', 'local-settings.json');

function readSettingsJson(): LocalSettings {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeSettingsJson(next: LocalSettings) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(next, null, 2));
  } catch {
    return;
  }
}

function mapSettings(row: any): LocalSettings {
  return {
    businessName: row.business_name || '',
    wifiName: row.wifi_name || '',
    branding: {
      businessName: row.business_name || '',
      portalHeading: row.portal_heading || '',
      welcomeMessage: row.welcome_message || '',
      logoUrl: row.logo_url || '',
      primaryColor: row.primary_color || '',
      secondaryColor: row.secondary_color || '',
      ssid: row.ssid || row.wifi_name || '',
      helpText: row.help_text || '',
      terms: row.terms || '',
      supportPhone: row.support_phone || '',
      look: row.look || 'classic',
    },
    announcement: {
      message: row.announcement_message || '',
      days: Number(row.announcement_days) || 0,
      savedAt: row.announcement_saved_at || '',
    },
    whatsappRequestNumber: row.whatsapp_request_number || '',
    whatsappGroupLink: row.whatsapp_group_link || '',
  };
}

function settingsRow(next: LocalSettings) {
  const branding = next.branding || {};
  return {
    business_name: next.businessName || branding.businessName || 'ibrah logics',
    wifi_name: next.wifiName || branding.ssid || 'ibrah_logics Free Wifi',
    portal_heading: branding.portalHeading || null,
    welcome_message: branding.welcomeMessage || null,
    logo_url: branding.logoUrl || null,
    primary_color: branding.primaryColor || null,
    secondary_color: branding.secondaryColor || null,
    ssid: branding.ssid || next.wifiName || null,
    help_text: branding.helpText || null,
    terms: branding.terms || null,
    support_phone: branding.supportPhone || null,
    look: branding.look || 'classic',
    announcement_message: next.announcement?.message || null,
    announcement_days: next.announcement?.days || 0,
    announcement_saved_at: next.announcement?.savedAt || null,
    whatsapp_request_number: next.whatsappRequestNumber || null,
    whatsapp_group_link: next.whatsappGroupLink || null,
    updated_at: new Date().toISOString(),
  };
}

export async function readLocalSettings(): Promise<LocalSettings> {
  const sb = supabaseAdmin();
  if (!sb) return readSettingsJson();
  const { data, error } = await sb.from('settings').select('*').order('updated_at', { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  const row = data?.[0];
  const json = readSettingsJson();
  if (!row) {
    if (json.businessName || json.branding) await writeLocalSettings(json);
    return json;
  }
  const mapped = mapSettings(row);
  if (!row.logo_url && json.branding?.logoUrl) {
    const merged = {
      ...mapped,
      businessName: json.businessName || mapped.businessName,
      wifiName: json.wifiName || mapped.wifiName,
      branding: { ...mapped.branding, ...json.branding },
      announcement: json.announcement || mapped.announcement,
    };
    await writeLocalSettings(merged);
    return merged;
  }
  return mapped;
}

export async function writeLocalSettings(next: LocalSettings) {
  writeSettingsJson(next);
  const sb = supabaseAdmin();
  if (!sb) return;
  const { data, error } = await sb.from('settings').select('id').limit(1);
  if (error) throw new Error(error.message);
  const id = data?.[0]?.id;
  if (id) {
    const { error: updateError } = await sb.from('settings').update(settingsRow(next)).eq('id', id);
    if (updateError) throw new Error(updateError.message);
    return;
  }
  const { error: insertError } = await sb.from('settings').insert(settingsRow(next));
  if (insertError) throw new Error(insertError.message);
}
