/** Copy of the installed app: working without a connection and new versions. */

const en = {
  title: 'You are offline',
  savedAt: 'You are seeing what was saved on this device on {date}.',
  nothingSaved: 'Pages you have not opened online on this device are not available.',
  changesPaused: 'Changes, approvals and agents are available again when the connection returns.',
  disabledReason: 'Not available offline',
  requestRead: 'You are offline and this page has not been saved on this device yet.',
  requestWrite: 'You are offline. Changes are available again when the connection returns.',
  updateTitle: 'New version available',
  updateBody: 'Reload to use the latest version of Lúmina W OS.',
  reload: 'Reload',
};

const es: typeof en = {
  title: 'Sin conexión',
  savedAt: 'Estás viendo lo que se guardó en este dispositivo el {date}.',
  nothingSaved:
    'Las páginas que no has abierto con conexión en este dispositivo no están disponibles.',
  changesPaused: 'Los cambios, las aprobaciones y los agentes vuelven cuando regrese la conexión.',
  disabledReason: 'No disponible sin conexión',
  requestRead: 'Estás sin conexión y esta página aún no se ha guardado en este dispositivo.',
  requestWrite: 'Estás sin conexión. Los cambios vuelven cuando regrese la conexión.',
  updateTitle: 'Nueva versión disponible',
  updateBody: 'Recarga para usar la última versión de Lúmina W OS.',
  reload: 'Recargar',
};

export const offlineCopy = { en, es };
