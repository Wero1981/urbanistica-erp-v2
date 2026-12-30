# Urbanística ERP v2 en Ubuntu Server

## Arquitectura y requisitos

La VM de Ubuntu Server LTS necesita una dirección estable, reloj sincronizado y conectividad LAN desde los equipos autorizados. En el servidor Windows use un adaptador virtual conectado a la LAN o configure el enrutamiento correspondiente. Reserve la IP en DHCP y registre un nombre en DNS local. Dimensione CPU, RAM, disco y respaldo según la carga y el crecimiento de documentos. No publique el ERP en Internet.

Instale Docker Engine con Compose v2.24.4 o superior (se usa `!override`), Bash, Python 3, curl, OpenSSL y util-linux para `flock`. Ejecute desde la raíz del proyecto con una cuenta autorizada sobre Docker local. El acceso al daemon equivale a privilegios administrativos. Django no recibe el socket.

| Red | Servicios | Uso |
|---|---|---|
| web | Caddy y frontend | React y estáticos servidos por Nginx |
| proxy, interna | Caddy y backend | Gunicorn en 8000, Django y auditoría |
| internal, interna | backend y db | MariaDB 10.11 en 3306 |

Solo Caddy publica los puertos HTTP y HTTPS. Restrinja ambos en el perímetro de la VM y en las reglas de reenvío de Docker. Revise la [interacción de Docker con UFW](https://docs.docker.com/engine/network/packet-filtering-firewalls/#docker-and-ufw) antes de habilitar la LAN. El puerto de salud 9090 se enlaza únicamente a loopback dentro de Caddy. Los servicios usan `unless-stopped`.

## Instalación desde cero

1. Prepare una copia de la rama revisada, incluido el catálogo oficial versionado en `backend/apps/locations/management/commands/CPdescarga.txt`. No copie entornos privados de desarrollo.
2. Solo si todavía no existe, cree el archivo privado. El segundo comando abre el editor de la terminal.

   ```bash
   test -e .env.production || install -m 600 .env.production.example .env.production
   ${EDITOR:-vi} .env.production
   ```

3. Genere tres valores independientes con un gestor de contraseñas. Use al menos 50 caracteres aleatorios para DJANGO_SECRET_KEY y contraseñas de alta entropía de al menos 12 caracteres para DB_PASSWORD y MARIADB_ROOT_PASSWORD. Use comillas simples de dotenv para valores literales. Nunca pase contraseñas como argumentos, no use trazas de shell y evite mostrar la configuración resuelta. Conserve el archivo cifrado en el respaldo. En una instalación existente, cambiar las variables no rota las credenciales de MariaDB.
4. Ajuste el acceso LAN según el apartado siguiente. Para una instalación con conectividad durante la preparación ejecute lo siguiente.

   ```bash
   bash scripts/deployment/compose.sh prod config
   docker pull mariadb:10.11
   docker pull caddy:2.10-alpine
   bash scripts/deployment/compose.sh prod config
   bash scripts/deployment/compose.sh prod build
   bash scripts/deployment/compose.sh prod init
   bash scripts/deployment/compose.sh prod doctor
   ```

5. Para una VM desconectada, construya y descargue antes las cuatro imágenes en un equipo de la misma arquitectura. Transfiéralas con `docker image save` y `docker image load`, verificando SHA-256 por un canal independiente. Lleve también la configuración, los scripts y los archivos montados. Omita pull y build en el destino. Una vez preparado el host, los servicios y la CA interna funcionan sin Internet.
6. Confirme las operaciones sensibles escribiendo PRODUCCION. En init introduzca los datos de la instalación, el nombre, apellidos, usuario y correo. Django solicita la contraseña dos veces sin eco. No se crea un superusuario técnico. No abra el acceso de los usuarios antes de finalizar doctor. Si ya ejecutó up y falta el administrador, vuelva a ejecutar init en una terminal interactiva. El diagnóstico devolverá un código de error hasta completar ese paso.

El primer `prod config` valida el modelo de Compose y las variables. Si falta la imagen de Caddy, indica que la comprobación del archivo está pendiente. Con la imagen local ejecuta `caddy validate` en un contenedor temporal sin red ni acceso a los volúmenes de producción. Tanto `init` como `up` descargan la imagen si falta y exigen que esa validación pase antes de acceder a MariaDB. Un archivo válido todavía puede fallar al arrancar por conflictos de puertos, DNS o permisos.

### Inicialización e idempotencia

El script usa el contexto local default, nombres de proyecto fijos y un entorno limpio. Exige permisos 600, rechaza enlaces simbólicos y valida la configuración sin imprimir secretos. El bloqueo compartido de init y up evita arranques simultáneos sobre el mismo archivo. Compose crea redes y volúmenes, espera a MariaDB y usa tareas temporales conectadas únicamente a internal mediante `docker/compose.task.yaml` para check --deploy, migrate, collectstatic e import_postal_code. La importación valida el catálogo, omite claves existentes y no borra registros. Consume memoria durante la validación.

| Datos | Origen |
|---|---|
| Tipos de inmueble y negocio | Migraciones properties.0003 y businesses.0003 |
| Reglas de notificación | notifications.0002_catalog |
| Identificador de instalación | system_settings.0001_initial |
| Roles, nombre y primer administrador ERP | installation_status e initialize_installation compartidos con Windows |
| Permisos | Valores por defecto de accounts.permissions y permisos explícitos existentes |
| SEPOMEX | import_postal_code con el archivo de la imagen |

Al repetir init, una instalación completa conserva su administrador. Si ya hay usuarios y la identidad no corresponde, deténgase y revise el estado. No borre usuarios ni cambie la base para forzar una inicialización. No se invoca la carga de demostración. Finalmente se inician backend, frontend y Caddy, se exporta la CA y se comprueban los servicios.

## Variables y acceso LAN

Conserve APP_ENV=production, DJANGO_DEBUG=false, DEMO_SEED_ENABLED=false, DB_HOST=db y DB_NAME=urbanistica_erp_v2. La plantilla inicial admite localhost. Para acceso desde otros equipos sustituya erp.example.test por el nombre LAN real resoluble en la VM y los clientes. También se admite una IPv4 estable. Mantenga localhost en ambos sitios para el diagnóstico.

```dotenv
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,erp.example.test
PRODUCTION_HTTP_PORT=8083
PRODUCTION_HTTPS_PORT=8444
ERP_HTTP_SITES=http://localhost:8083, http://erp.example.test:8083
ERP_HTTPS_SITES=https://localhost:8444, https://erp.example.test:8444
DJANGO_CSRF_TRUSTED_ORIGINS=http://localhost:8083,https://localhost:8444,http://erp.example.test:8083,https://erp.example.test:8444
ERP_PUBLIC_URL=https://erp.example.test:8444
```

Escriba cada sitio como `esquema://servidor:puerto`. Las dos listas de Caddy aceptan comas con o sin espacios. El script entrega a Caddy una coma y un espacio entre sitios. Use siempre el script para aplicar la configuración. Las listas de Django se conservan tal como están. Incluya el mismo conjunto de servidores en HTTP y HTTPS, sin duplicados, entradas vacías ni punto y coma. Los puertos deben ser distintos, entre 1 y 65535, excepto 9090 reservado para salud interna.

Para usar nombre e IP simultáneamente, agregue la IP de la VM a DJANGO_ALLOWED_HOSTS y un sitio con esa IP a cada lista y a los orígenes CSRF. Conserve el loopback de la plantilla para la salud del backend. Use una sola IP literal en las listas de sitios y tantos nombres DNS como necesite. Los clientes que se conectan por IP suelen omitir el nombre del servidor en TLS (SNI). Detrás de Docker, Caddy ve la dirección interna del contenedor. Por ello el script deriva ERP_DEFAULT_SNI de la IP configurada y la usa para elegir el certificado en esa conexión. No configure esa variable a mano. Puede consultar la IP de la interfaz LAN con `ip -br address`. Evite las interfaces de Docker. Si DHCP cambia la IP, actualice las listas, la URL pública si corresponde y el DNS. Ejecute config, up y doctor. Los certificados de los sitios nuevos se emiten con la CA persistente. En los clientes use el nombre o la IP de la VM, nunca localhost.

Cambie los puertos también en sitios, orígenes y URL pública. No use rutas ni barra final en los orígenes, ni asteriscos en los hosts. CORS_ALLOWED_ORIGINS puede quedar vacío con frontend y API del mismo origen. ERP_PUBLIC_URL se usa para copiar y generar QR. ERP_VERSION es opcional y debe corresponder al artefacto instalado.

DJANGO_HTTPS_ENABLED=true y DJANGO_TRUST_PROXY=true son obligatorios en este perfil. Con DJANGO_HTTPS_REQUIRED=false se permiten ambos protocolos y se desactiva HSTS. **HTTP expone credenciales, JWT, cookies y documentos a lectura y alteración en la LAN.** No lo use para iniciar sesión ni descargar la CA. Django puede emitir security.W004, W008, W012 y W016 por HSTS, redirección y cookies. No se silencian. Para uso definitivo instale la CA, establezca DJANGO_HTTPS_REQUIRED=true y ejecute prod up. Caddy redirige HTTP al puerto HTTPS configurado, Django activa cookies seguras y exige TLS. HSTS sigue desactivado para evitar fijar una política local antes de asegurar la confianza y renovación. Sin la nueva variable Django conserva el valor de DJANGO_HTTPS_ENABLED en instalaciones nativas.

ERP_PROXY_SUBNET debe ser una red Docker libre. Reserve ERP_BACKEND_IP para Gunicorn y ERP_PROXY_IP para Caddy. Deben ser distintas y pertenecer a esa red. Compose deriva ERP_TRUSTED_PROXIES con máscara /32 y FORWARDED_ALLOW_IPS de esa dirección. No confíe en toda la LAN. [Caddy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#defaults) obtiene la IP de la conexión y descarta los valores reenviados por clientes sin confianza. [Gunicorn](https://docs.gunicorn.org/en/stable/settings.html#forwarded-allow-ips) valida el origen del esquema y Auditoría valida la cadena de IP. Caddy enruta /api y /admin a Django y el resto a Nginx. Los archivos privados solo se consultan por la API autorizada. El límite total de petición es 64 MB, además de las reglas por archivo del ERP.

### Correo

Django 6.1 usa MAILERS. Solo desarrollo usa consola. EMAIL_HOST, EMAIL_PORT, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD y EMAIL_USE_TLS se leen como variables de entorno para las opciones SMTP. Sin servidor se usa loopback en el puerto 25, sin conexión al arrancar. Un envío real requiere un relay accesible y fallará si no existe. Las redes del backend son internas, por lo que un relay externo requiere planificar conectividad restringida. No exponga credenciales SMTP sin TLS.

## Certificados y dispositivos

Caddy genera su CA en caddy_data. El script docker/caddy/export-ca.sh copia únicamente root.crt a public_data con permisos 0644 y sustitución atómica. Django monta ese volumen en modo de lectura en /app/public y no ve las claves de Caddy. El comando prod up vuelve a exportar la CA. El administrador global puede descargarla en Administración → Configuración del sistema → Dispositivos una vez establecida una conexión de confianza. Para el primer equipo obtenga la copia por un canal administrativo seguro desde la VM.

```bash
docker exec urbanistica_prod-backend-1 cat /app/public/Urbanistica-CA.crt > Urbanistica-CA.crt
openssl x509 -in Urbanistica-CA.crt -noout -subject -dates -fingerprint -sha256
```

Compare la huella del certificado DER con la salida de doctor por un canal independiente. El hash del archivo PEM completo es distinto. En Windows use PowerShell para leer el archivo transferido y abra el asistente de instalación solo tras verificarlo.

```powershell
$ca = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new((Resolve-Path .\Urbanistica-CA.crt).Path)
$sha = [System.Security.Cryptography.SHA256]::Create()
[BitConverter]::ToString($sha.ComputeHash($ca.RawData))
$sha.Dispose()
```

En Windows abra el CRT, Instalar certificado, Usuario actual, Entidades de certificación raíz de confianza. En Ubuntu ejecute los siguientes comandos y reinicie el navegador. Algunos navegadores gestionan su propio almacén.

```bash
sudo install -m 644 Urbanistica-CA.crt /usr/local/share/ca-certificates/Urbanistica-CA.crt
sudo update-ca-certificates
curl --cacert Urbanistica-CA.crt https://erp.example.test:8444/
```

## Operación y recuperación

Use `bash scripts/deployment/compose.sh prod ACCION`. config valida, build reconstruye las imágenes de la aplicación, init prepara la instalación, up aplica configuración y arranca, status lista salud, logs resume eventos reconocidos entre las últimas 100 líneas de cada servicio, restart reinicia sin aplicar variables nuevas, stop detiene sin retirar datos. doctor comprueba salud, Django, migraciones, certificados, HTTP, HTTPS, rutas, catálogos y ausencia de DemoSeed. No comparta registros sin revisarlos. Dev y staging usan sus propios proyectos y archivos.

### Continuar después de una instalación parcial

Si la base, las migraciones, el catálogo y el administrador terminaron y falló Caddy, mantenga la misma carpeta, proyecto, credenciales, imágenes y volúmenes. Tras respaldar y actualizar los scripts revisados, corrija únicamente las variables de red necesarias. Si el único problema era la coma sin espacio, el script ya la normaliza.

```bash
bash scripts/deployment/compose.sh prod config
bash scripts/deployment/compose.sh prod status
bash scripts/deployment/compose.sh prod up
bash scripts/deployment/compose.sh prod doctor
```

`up` conserva el contenedor de MariaDB, consulta el estado de la instalación, aplica las variables a los servicios y exporta otra vez el certificado público y comprueba las rutas HTTP y HTTPS desde el servidor. Si la primera instalación se interrumpió antes de crear el administrador o completar migraciones, use `prod init` en una terminal. Puede repetirlo con la base original. No use restart para aplicar nuevas variables ni borre volúmenes. Si no reconoce una instalación que ya tenía administrador, compruebe el proyecto, la base y las credenciales originales antes de introducir datos.

Ante un fallo, revise el servicio, estado, salud, código de salida y los últimos eventos reconocidos. Se omite el texto libre para proteger credenciales. Si aparece un puerto ocupado, compruebe `sudo ss -ltnp` y elija puertos libres coherentes con la configuración. Si falla la CA, verifique los montajes de caddy_data y public_data sin copiar claves privadas. Doctor comprueba desde el servidor cada dirección HTTP y HTTPS, incluido el certificado correspondiente. Repita la prueba HTTPS desde otro equipo con la CA verificada para comprobar DNS y cortafuegos de la LAN.

| Volumen con prefijo urbanistica_prod_ | Política de respaldo |
|---|---|
| mariadb_data | Copia consistente de MariaDB con herramienta compatible o copia en frío con servicio detenido |
| private_data | Respaldar documentos en el mismo punto de recuperación que la base |
| caddy_data | Indispensable para conservar la CA. Cifrar y restringir las claves |
| caddy_config | Conservar con la configuración del despliegue |
| static_data | Regenerable con collectstatic de la misma versión |
| public_data | Regenerable desde la CA original con prod up |

Antes de cambios detenga escrituras, respalde datos, configuración privada, Caddy e imágenes identificadas por versión y digest. Ensaye la restauración en una VM aislada. En un fallo conserve los originales, restaure un conjunto consistente y ejecute config, up y doctor. Si cambió el esquema, no vuelva solo a la imagen anterior. Restaure también la base y documentos compatibles. Perder caddy_data obliga a redistribuir la nueva CA.

ERP_BACKEND_IMAGE y ERP_FRONTEND_IMAGE admiten etiquetas versionadas. Para una futura entrega desde GitHub Actions, GHCR privado y Releases, exija autorización administrativa, respaldo previo, verificación de firma y digest, migraciones revisadas y un plan de reversión. No hay actualizador, publicación ni acceso al daemon desde la aplicación.

### Pruebas de despliegue

Ejecute `python3 -B -m unittest discover scripts/deployment/tests` para validar las listas y el filtrado de diagnósticos sin Docker. Para las pruebas de integración use una VM de pruebas con las cuatro imágenes locales, Python con pexpect, curl y los demás requisitos de instalación.

```bash
python3 scripts/deployment/tests/integration.py --clean
python3 scripts/deployment/tests/integration.py
```

Cada ejecución crea un proyecto temporal con secretos nuevos, puertos locales aleatorios y resolución de erp.test solo en curl. La segunda provoca un conflicto de puerto, libera el puerto y verifica la recuperación, la repetición de init y la persistencia de la CA. Al finalizar se retiran los contenedores y redes del proyecto temporal. Se conservan sus volúmenes y la carpeta privada indicada al inicio. Reserve espacio para esos datos.

### Diagnóstico y lista de aceptación

- [ ] config identifica urbanistica_prod. En conflictos de red o puertos revise las reservas y mapeos sin eliminar recursos de otros ambientes.
- [ ] status muestra cuatro servicios saludables. Si falla db, revise disco y credenciales originales. Si falla backend, revise permisos del UID 10001 y migraciones.
- [ ] doctor termina correctamente. Si faltan catálogos o estáticos, revise los mensajes y repita init con respaldo previo.
- [ ] En errores 400 revise DJANGO_ALLOWED_HOSTS. En errores CSRF revise el esquema y puerto exactos. En fallos TLS revise DNS, reloj, nombre del sitio y huella.
- [ ] Desde un segundo equipo verifique HTTPS, login, IP de origen en Auditoría y descarga del certificado. Si se ve la IP del proxy revise ERP_PROXY_IP y la topología de la VM.
- [ ] Compruebe documentos con una sesión autorizada y rechazo de rutas privadas directas. Verifique que no haya datos de ejemplo.
- [ ] Tras reinicio compruebe el mismo identificador de instalación, datos, documentos y huella. Pruebe también la restauración de respaldo en un destino aislado.
