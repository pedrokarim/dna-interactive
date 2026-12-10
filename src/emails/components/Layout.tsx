import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { ReactNode } from "react";
import { dna, fonts } from "../theme";
import type { Locale } from "@/i18n/config";

/** Les emails couvrent les mêmes langues que le site. */
export type EmailLocale = Locale;

/** Locale du site → code BCP 47 valide pour l'attribut `lang`. */
const htmlLang: Record<EmailLocale, string> = {
  fr: "fr",
  en: "en",
  de: "de",
  es: "es",
  jp: "ja",
  kr: "ko",
  tc: "zh-Hant",
};

type Props = {
  preview: string;
  children: ReactNode;
  locale?: EmailLocale;
  /** Lien du pied de page (site public). */
  siteUrl?: string;
  /** Pourquoi le destinataire reçoit ce mail : la mention du pied de page en dépend. */
  reason?: EmailReason;
};

/**
 * `account` : action sur le compte (inscription, mot de passe, signalement).
 * `subscription` : annonces auxquelles le compte est abonné.
 * `contact` : message du formulaire de contact, reçu par l'équipe.
 */
export type EmailReason = "account" | "subscription" | "contact";

const footerCopy: Record<EmailLocale, { tagline: string; fine: Record<EmailReason, string> }> = {
  fr: {
    tagline: "Compagnon Duet Night Abyss",
    fine: {
      account:
        "Tu reçois cet email suite à une action sur ton compte DNA Interactive. Si tu n'es pas à l'origine de cette demande, ignore ce message.",
      subscription: "Tu reçois cet email parce que les annonces par email sont activées dans ton compte DNA Interactive.",
      contact:
        "Message envoyé depuis le formulaire de contact de dna.ascencia.re. Répondre à cet email écrit directement à son auteur.",
    },
  },
  en: {
    tagline: "Duet Night Abyss companion",
    fine: {
      account:
        "You're receiving this email because of an action on your DNA Interactive account. If you didn't request it, you can safely ignore this message.",
      subscription: "You're receiving this email because email announcements are turned on in your DNA Interactive account.",
      contact: "Sent from the contact form on dna.ascencia.re. Replying to this email writes straight to its author.",
    },
  },
  de: {
    tagline: "Begleiter für Duet Night Abyss",
    fine: {
      account:
        "Du erhältst diese E-Mail wegen einer Aktion in deinem DNA-Interactive-Konto. Falls du sie nicht angefordert hast, kannst du diese Nachricht ignorieren.",
      subscription: "Du erhältst diese E-Mail, weil Ankündigungen per E-Mail in deinem DNA-Interactive-Konto aktiviert sind.",
      contact:
        "Gesendet über das Kontaktformular von dna.ascencia.re. Eine Antwort auf diese E-Mail geht direkt an die Person, die sie geschrieben hat.",
    },
  },
  es: {
    tagline: "Compañero de Duet Night Abyss",
    fine: {
      account:
        "Recibes este correo por una acción en tu cuenta de DNA Interactive. Si no la has solicitado, puedes ignorar este mensaje.",
      subscription: "Recibes este correo porque tienes activados los anuncios por correo en tu cuenta de DNA Interactive.",
      contact: "Enviado desde el formulario de contacto de dna.ascencia.re. Al responder a este correo, escribes directamente a su autor.",
    },
  },
  jp: {
    tagline: "Duet Night Abyss のお供に",
    fine: {
      account:
        "このメールは、DNA Interactive アカウントでの操作に伴ってお送りしています。お心当たりがない場合は、そのまま破棄してください。",
      subscription: "このメールは、DNA Interactive アカウントでメールによるお知らせを有効にしているためお送りしています。",
      contact: "dna.ascencia.re のお問い合わせフォームから送信されました。このメールに返信すると、送信者に直接届きます。",
    },
  },
  kr: {
    tagline: "Duet Night Abyss 동반자",
    fine: {
      account:
        "이 메일은 DNA Interactive 계정에서 발생한 작업으로 인해 발송되었습니다. 요청하지 않으셨다면 이 메시지를 무시하셔도 됩니다.",
      subscription: "DNA Interactive 계정에서 이메일 공지를 켜 두셨기 때문에 이 메일이 발송되었습니다.",
      contact: "dna.ascencia.re 문의 양식으로 보낸 메시지입니다. 이 메일에 답장하면 작성자에게 바로 전달됩니다.",
    },
  },
  tc: {
    tagline: "Duet Night Abyss 夥伴",
    fine: {
      account: "你收到這封郵件，是因為你的 DNA Interactive 帳號有相關操作。若非你本人所為，可直接忽略這則訊息。",
      subscription: "你收到這封郵件，是因為你的 DNA Interactive 帳號開啟了電子郵件公告。",
      contact: "這則訊息來自 dna.ascencia.re 的聯絡表單。回覆此郵件即可直接寫信給發送者。",
    },
  },
};

/**
 * Layout de base des emails : fond sombre, carte bordée d'or, en-tête avec la
 * marque et un filet doré, petit pied de page. Coins nets comme sur le site.
 */
export function EmailLayout({
  preview,
  children,
  locale = "en",
  siteUrl = "https://dna.ascencia.re",
  reason = "account",
}: Props) {
  const copy = footerCopy[locale];
  return (
    <Html lang={htmlLang[locale]}>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={body}>
        <Container style={container}>
          {/* En-tête marque */}
          <Section style={header}>
            <Img
              src={`${siteUrl}/assets/images/logo_optimized.png`}
              width="60"
              height="60"
              alt="DNA Interactive"
              style={logo}
            />
            <Text style={kicker}>DNA&nbsp;INTERACTIVE</Text>
            <div style={rule} />
          </Section>

          {/* Carte principale */}
          <Section style={card}>{children}</Section>

          {/* Pied de page */}
          <Section style={footer}>
            <Text style={footerText}>
              {copy.tagline} ·{" "}
              <Link href={siteUrl} style={footerLink}>
                dna.ascencia.re
              </Link>
            </Text>
            <Hr style={footerHr} />
            <Text style={footerFine}>{copy.fine[reason]}</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

const body: React.CSSProperties = {
  backgroundColor: dna.ink,
  margin: 0,
  padding: "32px 12px",
  fontFamily: fonts.sans,
};

const container: React.CSSProperties = {
  maxWidth: "560px",
  margin: "0 auto",
};

const header: React.CSSProperties = {
  padding: "0 4px 18px",
  textAlign: "center",
};

const logo: React.CSSProperties = {
  display: "block",
  margin: "0 auto 12px",
};

const kicker: React.CSSProperties = {
  margin: 0,
  color: dna.gold,
  fontSize: "12px",
  fontWeight: 700,
  letterSpacing: "4px",
  textTransform: "uppercase",
  textAlign: "center",
};

const rule: React.CSSProperties = {
  marginTop: "10px",
  height: "2px",
  background: `linear-gradient(90deg, ${dna.gold}, ${dna.goldBright}, ${dna.gold})`,
};

const card: React.CSSProperties = {
  backgroundColor: dna.panel,
  border: `1px solid ${dna.line}`,
  padding: "32px",
};

const footer: React.CSSProperties = {
  padding: "20px 4px 0",
};

const footerText: React.CSSProperties = {
  margin: 0,
  color: dna.muted,
  fontSize: "12px",
};

const footerLink: React.CSSProperties = {
  color: dna.gold,
  textDecoration: "none",
};

const footerHr: React.CSSProperties = {
  borderColor: dna.line,
  margin: "12px 0",
};

const footerFine: React.CSSProperties = {
  margin: 0,
  color: dna.muted2,
  fontSize: "11px",
  lineHeight: "16px",
};
