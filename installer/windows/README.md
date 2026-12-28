# Urbanística ERP para Windows x64

Este paquete es un candidato de prueba. La distribución no está firmada. El workflow de Windows genera un artefacto temporal de Actions y no crea una release de GitHub.

## Instalación y acceso

1. Utilice Windows x64 con PowerShell 5.1, curl, discos NTFS y una cuenta administrativa. Para ensayar una primera instalación use un equipo desechable. Compruebe el SHA-256 del EXE contra el valor obtenido del run autorizado antes de ejecutarlo.
2. Elija una carpeta de programa protegida y otra vacía y dedicada a documentos. Se recomienda la ruta propuesta bajo Program Files. No utilice una carpeta accesible para escritura por usuarios sin privilegios, carpetas compartidas, puntos de unión ni directorios del sistema. El instalador restringe las ACL de los documentos.
3. En la consola introduzca nombre de instalación, nombre, apellidos, usuario, correo y contraseña del primer administrador. El instalador solicita confirmación. No hay cuenta predeterminada. Para pruebas desatendidas se usa una entrada explícita cifrada con DPAPI por el mismo usuario en el mismo equipo. Consulte `build/Test-Installer.ps1`. Nunca incluya la contraseña en argumentos o logs.
4. Consulte `%ProgramData%\UrbanisticaERP\Public\resultado.txt` como administrador. Contiene el nombre de servidor, el puerto, la IP alternativa cuando se detectó una interfaz física adecuada y el hash del certificado de confianza. La verificación local HTTPS no demuestra que el DNS o el firewall de otro equipo funcionen.
5. Copie **solo** `Public\Urbanistica-CA.crt` a los clientes autorizados por un medio confiable. Compare el SHA-256 por un canal independiente con el valor del servidor antes de confiar en la autoridad. La confianza en una CA alcanza a cualquier certificado emitido por ella. No distribuya la carpeta Certificates, claves privadas, archivos de configuración ni XML de servicio. Importe la CA en las autoridades raíz de confianza del usuario que accederá, incluso en el servidor si allí se usa el navegador. Retire la confianza de los clientes al dar de baja el servidor.
6. Abra la dirección HTTPS sin omitir advertencias de certificado. Desde Edge o Chrome use la opción de instalar la aplicación del sitio. La PWA requiere conexión. No hay caché de respuestas en el service worker. La interfaz pide confirmación antes de recargar una versión nueva. Caddy envía `private, no-store` en la API.

## Operación

- MariaDB, el backend y Caddy son servicios independientes con inicio automático, dependencias en ese orden y reinicio de recuperación. La cuenta LocalService recibe acceso por SID de servicio. WinSW recibe la configuración de cada proceso en un directorio protegido. La aplicación utiliza permisos DML sobre su base. La preparación de esquema tiene una cuenta separada.
- El instalador busca puertos TCP disponibles a partir de 33306 para MariaDB, 18000 para Waitress y 8443 para HTTPS. Los dos primeros están en 127.0.0.1. En reinstalación se mantienen los puertos. Un conflicto interrumpe la operación para no terminar procesos ajenos.
- La regla de entrada para HTTPS permite únicamente la subred local en perfiles privado y dominio. No se abren puertos en el router. El administrador debe comprobar las políticas externas del equipo.
- Tras un cambio de DHCP o nombre del servidor, ejecute `scripts\Refresh-Network.ps1` como administrador desde la versión instalada. Detecta la dirección privada de una interfaz física con puerta de enlace, compara la configuración y reinicia backend y web solo si cambió. Compruebe el informe en Configuración del sistema y pruebe ambas direcciones desde otro equipo. Sin una interfaz admitida queda disponible el nombre de servidor. No hay sondeo ni actualización remota en segundo plano.
- Antes de reinstalar asegure una copia consistente de MariaDB, los documentos y ProgramData. Mantenga las mismas rutas. La configuración, DB, documentos y CA sobreviven a la retirada de binarios. Una reparación recupera los valores previamente generados. El instalador comprueba el UUID y evita recrear administradores. No instale una versión anterior del esquema.
- Si falla una instalación se retiran los servicios registrados y la regla creada en el intento. Se conservan la información persistente y los archivos para diagnóstico. En una actualización se intenta recuperar los XML y configuraciones anteriores. No se revierten sentencias DDL ya confirmadas por MariaDB. Una inicialización física de MariaDB incompleta requiere revisión manual antes del reintento.
- El desinstalador retira servicios y regla de red. No elimina la base, los documentos, los secretos ni la CA. Después de la desinstalación mantenga protegido el directorio de estado.

## Compilación y pruebas

En Windows de compilación se requieren Git, CPython 3.12 x64, Node 22 e Inno Setup 6. El runtime de destino es independiente. Compile el frontend con `VITE_API_URL=/api` y ejecute `installer/windows/build/Build-Installer.ps1 -Output C:\SalidaERP` desde la raíz del repositorio. El empaquetador toma del índice de Git los módulos, la configuración, las plantillas y SEPOMEX. Comprueba los binarios y wheels contra `build/dependencies.json`. Una discrepancia detiene el proceso. Revise procedencia, soporte de seguridad, licencias y hashes antes de renovar el inventario. Las versiones están fijadas para reproducibilidad.

El flujo `windows-build.yml` conserva las pruebas de componentes nativos. `windows-release.yml` compila el candidato y comprueba el ciclo de instalación en un runner Windows de GitHub. Solo publica el EXE y su SHA-256 como artefacto si la prueba pasa. El flujo Linux conserva la suite general. Consulte también [los comandos Django](../../backend/docs/INSTALACION-WINDOWS.md).

### Pruebas que requieren una VM o equipo físico

- Instalación gráfica en Windows en español con UAC, rutas con espacios y acentos, credenciales no ASCII y rechazo de contraseña inválida.
- Arranque en frío tras reiniciar Windows, recuperación tras fallos de servicios y apagado durante cada etapa. Probar restauración desde respaldo.
- Comprobar permisos efectivos con usuarios estándar y cuentas de servicio, ausencia de acceso externo a MariaDB y Waitress, conflicto con puertos ocupados y coexistencia con otras instancias.
- Probar dos clientes LAN, cambio real de DHCP, DNS fallido, confianza y renovación de CA, instalación de PWA y actualización con formularios sin guardar.
- Verificar que la desinstalación preserva archivos, usuarios e identidad después de una reinstalación desde cero.
