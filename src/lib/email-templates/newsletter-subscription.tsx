import * as React from "react";
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Text,
  Img,
} from "@react-email/components";

interface NewsletterSubscriptionEmailProps {
  brandName: string;
  brandWebsite: string;
  logoUrl?: string;
  unsubscribeUrl?: string;
}

export const NewsletterSubscriptionEmail = ({
  brandName = "VeggieDoor",
  brandWebsite = "veggiedoor.com",
  logoUrl,
  unsubscribeUrl,
}: NewsletterSubscriptionEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Welcome to the {brandName} Harvest!</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          {logoUrl ? (
            <Img src={logoUrl} width="120" height="auto" alt={brandName} style={logo} />
          ) : (
            <Heading style={logoText}>{brandName}</Heading>
          )}
        </Section>
        
        <Section style={content}>
          <Heading style={h1}>You're on the list! 🌿</Heading>
          <Text style={text}>
            Thank you for subscribing to <strong>{brandName}</strong>. You are now part of a community that values farm-fresh quality and modern agrarian living.
          </Text>
          
          <Text style={text}>
            Get ready for seasonal updates, exclusive harvest offers, and nutrition insights delivered straight to your inbox.
          </Text>

          <Section style={buttonContainer}>
            <Link href={`https://${brandWebsite}/shop`} style={button}>
              Explore the Shop
            </Link>
          </Section>
        </Section>

        <Section style={footer}>
          <Text style={footerText}>
            © {new Date().getFullYear()} {brandName} · Fresh from the farm to your door.
          </Text>
          <Text style={footerText}>
            <Link href={`https://${brandWebsite}`} style={footerLink}>{brandWebsite}</Link>
            {unsubscribeUrl && (
              <>
                {" · "}
                <Link href={unsubscribeUrl} style={footerLink}>Unsubscribe</Link>
              </>
            )}
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
);

export default NewsletterSubscriptionEmail;

const main = {
  backgroundColor: "#f9fafb",
  fontFamily: "'Instrument Serif', serif, 'Inter', sans-serif",
};

const container = {
  margin: "40px auto",
  padding: "20px",
  width: "600px",
  backgroundColor: "#ffffff",
  borderRadius: "24px",
  border: "1px solid #e5e7eb",
  overflow: "hidden" as const,
};

const header = {
  padding: "32px",
  textAlign: "center" as const,
  backgroundColor: "#f0fdf4",
};

const logo = {
  margin: "0 auto",
};

const logoText = {
  fontSize: "24px",
  color: "#166534",
  margin: "0",
  fontWeight: "800",
  letterSpacing: "0.05em",
};

const content = {
  padding: "40px 32px",
};

const h1 = {
  fontSize: "28px",
  fontWeight: "bold" as const,
  color: "#064e3b",
  margin: "0 0 20px",
  textAlign: "center" as const,
};

const text = {
  fontSize: "16px",
  color: "#374151",
  lineHeight: "1.6",
  margin: "0 0 20px",
};

const buttonContainer = {
  textAlign: "center" as const,
  marginTop: "32px",
};

const button = {
  backgroundColor: "#15803d",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: "bold",
  borderRadius: "99px",
  padding: "14px 32px",
  textDecoration: "none",
  display: "inline-block",
};

const footer = {
  padding: "32px",
  backgroundColor: "#f9fafb",
  textAlign: "center" as const,
  borderTop: "1px solid #e5e7eb",
};

const footerText = {
  fontSize: "12px",
  color: "#6b7280",
  margin: "4px 0",
};

const footerLink = {
  color: "#15803d",
  textDecoration: "underline",
};
