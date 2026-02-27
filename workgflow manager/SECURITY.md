# Security Guide for CANN.ON.AI

This document outlines the security measures implemented in this application.

## 🔐 Implemented Security Measures

### 1. API Key Protection
- **Environment Variables**: API keys are loaded from `.env.local` (not committed to git)
- **Gitignore**: Added comprehensive rules to prevent accidental commits of sensitive files
- **Example File**: Provided `.env.example` as a template

### 2. Content Security Policy (CSP)
The application implements a strict CSP via meta tags:
- `default-src 'self'` - Only allow resources from same origin
- `script-src` - Restricted to self, inline (required for React), and trusted CDNs
- `style-src` - Self and Google Fonts
- `connect-src` - Restricted to known API endpoints (Gemini, Zapier, Make, n8n)
- `frame-src 'none'` - Prevent clickjacking
- `object-src 'none'` - Prevent plugin-based attacks

### 3. XSS Protection
- **Input Sanitization**: All user inputs are sanitized using `Validation.sanitizeString()`
- **HTML Escaping**: Special characters are escaped to prevent script injection
- **Content Validation**: Dangerous content patterns are detected and rejected
- **React's Built-in Protection**: JSX automatically escapes content

### 4. Rate Limiting
Implemented rate limiting for all API operations:
- Safety checks: 30/minute
- Message generation: 20/minute
- Post generation: 10/minute
- Image generation: 5/minute
- Video generation: 2/5 minutes

### 5. Input Validation
All inputs are validated for:
- **Length limits**: Maximum lengths enforced (e.g., name: 100 chars, content: 5000 chars)
- **URL validation**: Webhook URLs must match known patterns (Zapier, Make, n8n)
- **Type checking**: All inputs are type-validated before processing
- **Dangerous content**: Scripts, iframes, and event handlers are rejected

### 6. Secure Storage
- **localStorage Limits**: 1MB max per item, max item counts enforced
- **Data Sanitization**: All data is sanitized before storage
- **Prefix-based Cleanup**: Secure clearing of app-specific data only

### 7. Webhook Security
- **URL Validation**: Only HTTPS URLs from trusted domains allowed
- **Content Sanitization**: All webhook payloads are sanitized
- **Rate Limiting**: Webhook calls are rate-limited per profile
- **Request Headers**: Custom headers identify the source

### 8. Security Headers
Additional security headers in `index.html`:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` - Restricts access to sensitive APIs

## 🛡️ Security Best Practices for Users

### Environment Setup
1. **Never commit `.env.local`** - It contains your API keys
2. **Use strong API keys** - Rotate keys regularly
3. **Validate webhook URLs** - Only use trusted automation platforms

### Webhook Configuration
When configuring webhooks in Settings:
- Only use HTTPS URLs
- Verify the URL belongs to Zapier, Make.com, or n8n.cloud
- Test with small payloads first
- Monitor for unexpected behavior

### Content Safety
The application includes an AI-powered safety layer that:
- Detects banned keywords
- Analyzes content for policy violations
- Flags potentially problematic posts
- Requires manual approval for flagged content

## 🔍 Security Testing

Run security-focused tests:
```bash
npm test
```

The test suite includes validation of:
- Input sanitization
- Rate limiting
- URL validation
- Content security

## 🚨 Reporting Security Issues

If you discover a security vulnerability:
1. Do not open a public issue
2. Document the vulnerability with reproduction steps
3. Follow responsible disclosure practices

## 📋 Security Checklist

- [x] API keys in environment variables
- [x] CSP headers implemented
- [x] XSS protection enabled
- [x] Rate limiting on all endpoints
- [x] Input validation on all forms
- [x] Secure localStorage usage
- [x] Webhook URL validation
- [x] Security headers configured
- [x] Content sanitization
- [x] Gitignore for sensitive files
