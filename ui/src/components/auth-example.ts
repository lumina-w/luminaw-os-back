import type { CodeVerificationLabels } from '@/components/organisms/code-verification/code-verification';
import type { PasswordRecoveryLabels } from '@/components/organisms/password-recovery/password-recovery';
import type { SignInFormLabels } from '@/components/organisms/sign-in-form/sign-in-form';
import type { SignUpFormLabels } from '@/components/organisms/sign-up-form/sign-up-form';
import type { SocialSignInLabels } from '@/components/organisms/social-sign-in/social-sign-in';
import type { TwoFactorSetupLabels } from '@/components/organisms/two-factor-setup/two-factor-setup';

/** Copy of every authentication screen in one language, as a product would pass it. */
export interface AuthCopy {
  titles: {
    signIn: string;
    signUp: string;
    twoFactor: string;
    twoFactorSetup: string;
    emailCode: string;
    recovery: string;
  };
  descriptions: {
    signIn: string;
    signUp: string;
    twoFactor: string;
    twoFactorSetup: string;
    emailCode: string;
    recovery: string;
  };
  signIn: SignInFormLabels;
  signUp: SignUpFormLabels;
  terms: string;
  social: SocialSignInLabels;
  twoFactor: CodeVerificationLabels;
  twoFactorSetup: TwoFactorSetupLabels;
  emailCode: CodeVerificationLabels;
  recovery: PasswordRecoveryLabels;
}

export const authCopy: Record<'en' | 'es', AuthCopy> = {
  en: {
    titles: {
      signIn: 'Sign in',
      signUp: 'Create your account',
      twoFactor: 'Two-step verification',
      twoFactorSetup: 'Link your authenticator app',
      emailCode: 'Confirm your email',
      recovery: 'Recover your password',
    },
    descriptions: {
      signIn: 'Use the email and password of your account.',
      signUp: 'It takes a minute. You will confirm your email next.',
      twoFactor: 'Type the code your authenticator app shows.',
      twoFactorSetup: 'Your account asks for a code from an app on your phone at every sign-in.',
      emailCode: 'We sent a six-digit code to ana@example.com.',
      recovery: 'Prove it is you, then choose a new password.',
    },
    signIn: {
      email: 'Email',
      emailPlaceholder: 'name@example.com',
      password: 'Password',
      passwordPlaceholder: 'Your password',
      revealPassword: 'Show password',
      submit: 'Sign in',
      pending: 'Signing in',
      fillRequired: 'Fill in every required field first.',
      invalidEmail: 'Write a valid email.',
      forgotPassword: 'Forgot your password?',
      createAccount: 'Create an account',
    },
    signUp: {
      name: 'Full name',
      namePlaceholder: 'Ana Restrepo',
      email: 'Email',
      emailPlaceholder: 'name@example.com',
      password: 'Password',
      passwordPlaceholder: 'A new password',
      passwordHelper: (min) => `At least ${min} characters.`,
      confirmPassword: 'Repeat the password',
      confirmPasswordPlaceholder: 'The same password',
      revealPassword: 'Show password',
      submit: 'Create account',
      pending: 'Creating account',
      fillRequired: 'Fill in every required field first.',
      invalidEmail: 'Write a valid email.',
      passwordTooShort: (min) => `Use at least ${min} characters.`,
      passwordMismatch: 'The passwords do not match.',
      signIn: 'I already have an account',
    },
    social: {
      providers: {
        google: 'Continue with Google',
        github: 'Continue with GitHub',
        linkedin: 'Continue with LinkedIn',
      },
      divider: 'or with your email',
    },
    terms: 'I accept the terms of service and the privacy policy.',
    twoFactor: {
      code: 'Code from your authenticator app',
      codePlaceholder: '123456',
      submit: 'Verify',
      pending: 'Verifying',
      fillRequired: 'Write the six digits of the code first.',
      alternative: 'Use another method',
    },
    twoFactorSetup: {
      scan: 'Scan this code with Google Authenticator, 1Password, Authy or a similar app.',
      qrAlt: 'QR code to link the authenticator app',
      manualEntry: 'Or type this key:',
      copySecret: 'Copy key',
      copied: 'Key copied',
      code: 'First code the app shows',
      codePlaceholder: '123456',
      submit: 'Link app',
      pending: 'Linking',
      fillRequired: 'Write the six digits of the code first.',
    },
    emailCode: {
      code: 'Code from the email',
      codePlaceholder: '123456',
      submit: 'Confirm email',
      pending: 'Confirming',
      fillRequired: 'Write the six digits of the code first.',
      resend: 'Resend code',
      resending: 'Sending',
      resendIn: (time) => `Resend in ${time}`,
    },
    recovery: {
      stepVerify: 'Verify',
      stepPassword: 'New password',
      progress: (step, total) => `Step ${step} of ${total}`,
      email: 'Email',
      emailPlaceholder: 'name@example.com',
      method: 'Verify with',
      methodPlaceholder: 'Choose a method',
      methods: { email: 'A code by email', authenticator: 'My authenticator app' },
      noMethods: 'No method available',
      emailFirst: 'Write your email first.',
      sendCode: 'Send code',
      sendingCode: 'Sending',
      resendCode: 'Resend code',
      resendIn: (time) => `Resend in ${time}`,
      emailCode: 'Code from the email',
      appCode: 'Code from the app',
      codePlaceholder: '123456',
      verify: 'Verify',
      verifying: 'Verifying',
      newPassword: 'New password',
      newPasswordPlaceholder: 'A new password',
      passwordHelper: (min) => `At least ${min} characters.`,
      confirmPassword: 'Repeat the password',
      confirmPasswordPlaceholder: 'The same password',
      revealPassword: 'Show password',
      save: 'Save password',
      saving: 'Saving',
      fillRequired: 'Fill in every required field first.',
      invalidEmail: 'Write a valid email.',
      passwordTooShort: (min) => `Use at least ${min} characters.`,
      passwordMismatch: 'The passwords do not match.',
      cancel: 'Back to sign in',
      lostAccess: 'I lost access to my email or my app',
    },
  },
  es: {
    titles: {
      signIn: 'Iniciar sesión',
      signUp: 'Crear tu cuenta',
      twoFactor: 'Verificación en dos pasos',
      twoFactorSetup: 'Vincular tu app autenticadora',
      emailCode: 'Confirmar tu correo',
      recovery: 'Recuperar tu contraseña',
    },
    descriptions: {
      signIn: 'Usa el correo y la contraseña de tu cuenta.',
      signUp: 'Toma un minuto. Después confirmas tu correo.',
      twoFactor: 'Escribe el código que muestra tu app autenticadora.',
      twoFactorSetup: 'Tu cuenta pide un código de una app de tu celular cada vez que entras.',
      emailCode: 'Enviamos un código de seis dígitos a ana@example.com.',
      recovery: 'Demuestra que eres tú y luego elige una contraseña nueva.',
    },
    signIn: {
      email: 'Correo',
      emailPlaceholder: 'nombre@example.com',
      password: 'Contraseña',
      passwordPlaceholder: 'Tu contraseña',
      revealPassword: 'Mostrar contraseña',
      submit: 'Entrar',
      pending: 'Entrando',
      fillRequired: 'Completa primero los campos obligatorios.',
      invalidEmail: 'Escribe un correo válido.',
      forgotPassword: '¿Olvidaste tu contraseña?',
      createAccount: 'Crear una cuenta',
    },
    signUp: {
      name: 'Nombre completo',
      namePlaceholder: 'Ana Restrepo',
      email: 'Correo',
      emailPlaceholder: 'nombre@example.com',
      password: 'Contraseña',
      passwordPlaceholder: 'Una contraseña nueva',
      passwordHelper: (min) => `Al menos ${min} caracteres.`,
      confirmPassword: 'Repetir la contraseña',
      confirmPasswordPlaceholder: 'La misma contraseña',
      revealPassword: 'Mostrar contraseña',
      submit: 'Crear cuenta',
      pending: 'Creando cuenta',
      fillRequired: 'Completa primero los campos obligatorios.',
      invalidEmail: 'Escribe un correo válido.',
      passwordTooShort: (min) => `Usa al menos ${min} caracteres.`,
      passwordMismatch: 'Las contraseñas no coinciden.',
      signIn: 'Ya tengo una cuenta',
    },
    social: {
      providers: {
        google: 'Continuar con Google',
        github: 'Continuar con GitHub',
        linkedin: 'Continuar con LinkedIn',
      },
      divider: 'o con tu correo',
    },
    terms: 'Acepto los términos del servicio y la política de privacidad.',
    twoFactor: {
      code: 'Código de tu app autenticadora',
      codePlaceholder: '123456',
      submit: 'Verificar',
      pending: 'Verificando',
      fillRequired: 'Escribe primero los seis dígitos del código.',
      alternative: 'Usar otro método',
    },
    twoFactorSetup: {
      scan: 'Escanea este código con Google Authenticator, 1Password, Authy o una app similar.',
      qrAlt: 'Código QR para vincular la app autenticadora',
      manualEntry: 'O escribe esta clave:',
      copySecret: 'Copiar clave',
      copied: 'Clave copiada',
      code: 'Primer código que muestra la app',
      codePlaceholder: '123456',
      submit: 'Vincular app',
      pending: 'Vinculando',
      fillRequired: 'Escribe primero los seis dígitos del código.',
    },
    emailCode: {
      code: 'Código del correo',
      codePlaceholder: '123456',
      submit: 'Confirmar correo',
      pending: 'Confirmando',
      fillRequired: 'Escribe primero los seis dígitos del código.',
      resend: 'Reenviar código',
      resending: 'Enviando',
      resendIn: (time) => `Reenviar en ${time}`,
    },
    recovery: {
      stepVerify: 'Verificar',
      stepPassword: 'Contraseña nueva',
      progress: (step, total) => `Paso ${step} de ${total}`,
      email: 'Correo',
      emailPlaceholder: 'nombre@example.com',
      method: 'Verificar con',
      methodPlaceholder: 'Elige un método',
      methods: { email: 'Un código por correo', authenticator: 'Mi app autenticadora' },
      noMethods: 'No hay métodos disponibles',
      emailFirst: 'Escribe primero tu correo.',
      sendCode: 'Enviar código',
      sendingCode: 'Enviando',
      resendCode: 'Reenviar código',
      resendIn: (time) => `Reenviar en ${time}`,
      emailCode: 'Código del correo',
      appCode: 'Código de la app',
      codePlaceholder: '123456',
      verify: 'Verificar',
      verifying: 'Verificando',
      newPassword: 'Contraseña nueva',
      newPasswordPlaceholder: 'Una contraseña nueva',
      passwordHelper: (min) => `Al menos ${min} caracteres.`,
      confirmPassword: 'Repetir la contraseña',
      confirmPasswordPlaceholder: 'La misma contraseña',
      revealPassword: 'Mostrar contraseña',
      save: 'Guardar contraseña',
      saving: 'Guardando',
      fillRequired: 'Completa primero los campos obligatorios.',
      invalidEmail: 'Escribe un correo válido.',
      passwordTooShort: (min) => `Usa al menos ${min} caracteres.`,
      passwordMismatch: 'Las contraseñas no coinciden.',
      cancel: 'Volver a iniciar sesión',
      lostAccess: 'Perdí el acceso a mi correo o a mi app',
    },
  },
};

/** Fictitious key and a QR-like image for stories; neither links a real account. */
export const exampleSecret = 'JBSWY3DPEHPK3PXP';

function exampleQrSvg(): string {
  const size = 25;
  const cells: string[] = [];
  const finder = (x: number, y: number) =>
    `<rect x="${x}" y="${y}" width="7" height="7"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3"/>`;
  let seed = 7;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const inFinder = (x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16);
      seed = (seed * 1103515245 + 12345) % 2147483648;
      if (!inFinder && seed % 3 === 0) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 27 27" shape-rendering="crispEdges"><rect x="-1" y="-1" width="27" height="27" fill="#fff"/>${finder(0, 0)}${finder(18, 0)}${finder(0, 18)}${cells.join('')}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const exampleQrCode = exampleQrSvg();
