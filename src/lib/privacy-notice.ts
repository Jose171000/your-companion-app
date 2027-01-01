/**
 * Aviso de privacidad sobre el registro de actividad. La versión debe ser la misma que PRIVACY_VERSION del servidor
 * (src/activity/activity.constants.ts): si el texto cambia, se sube en los dos lados y todos vuelven a aceptarlo.
 */
export const PRIVACY_VERSION = '2026-12-31';
export const PRIVACY_EMAIL = 'synkroaiecom@gmail.com';

export const PRIVACY_TITLE = 'Aviso de privacidad y uso de datos';

export const PRIVACY_PARAGRAPHS: string[] = [
  'Para mejorar Synkro y darte mejor soporte, registramos cómo usas la plataforma: tus ingresos, las secciones que abres, los botones que tocas y las acciones que realizas, con su fecha y hora.',
  'También guardamos tus conversaciones con Synkrito, el asistente: lo que le escribes y lo que te responde. Las usamos para atenderte mejor y podemos resumirlas con inteligencia artificial. Se guardan hasta 2 años desde su último mensaje, o hasta que las borres.',
  'Para responderte, Synkrito usa un servicio externo de inteligencia artificial (DeepSeek), que procesa y guarda esos datos en China. No escribas en el chat contraseñas ni datos personales de tus clientes.',
  'Fuera de ese chat, el registro no incluye lo que escribes, tus contraseñas ni los datos personales de tus clientes.',
  'Esta información la ven solo los administradores de Synkro y se usa únicamente para analizar el uso del servicio y darte soporte. El registro de uso se conserva 90 días en detalle; después solo se guardan resúmenes (por ejemplo, cuántas veces se usó cada sección), hasta por 2 años.',
  `Puedes escribirnos a ${PRIVACY_EMAIL} para consultar, corregir o pedir la eliminación de tus datos.`,
];
