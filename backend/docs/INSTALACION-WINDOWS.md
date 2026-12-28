# Urbanística ERP v2 en Windows nativo

Esta guía cubre la preparación del backend y la inicialización de una instalación nueva. Ejecutar los comandos desde `backend` con una cuenta de Windows sin privilegios administrativos que tenga acceso a la instalación. Usar una base MariaDB exclusiva y vacía. Antes de migrar, comprobar el servidor, el puerto y el nombre de la base. Mantener separados los entornos de pruebas y producción.

## Dependencias y compatibilidad

El objetivo verificado para la resolución de paquetes es CPython 3.12 de 64 bits para Windows x64. Crear un entorno virtual exclusivo. Los comandos se pueden ejecutar desde una consola de Windows sin activar el entorno.

```text
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install --only-binary=:all: -r requirements-windows.txt
.venv\Scripts\python.exe -m pip check
```

- `requirements-windows.txt` toma las versiones comunes de `requirements.txt` mediante restricciones de pip. Distribuir ambos archivos juntos. Gunicorn queda fuera de la selección para Windows.
- [Waitress](https://docs.pylonsproject.org/projects/waitress/en/stable/) sirve la aplicación WSGI de Django. La versión elegida es 3.0.2.
- Django 6.1.3 requiere Python 3.12 o posterior. `tzdata` proporciona la base de zonas horarias para [zoneinfo de Python](https://docs.python.org/3/library/zoneinfo.html).
- Se verificó la disponibilidad de `mysqlclient-2.3.1-cp312-cp312-win_amd64.whl`. El resto de los paquetes seleccionados dispone de wheels independientes de plataforma. Para otra arquitectura o versión de Python, volver a validar la resolución antes de distribuir.
- El código existente que valida certificados de empresa invoca `openssl x509`. Comprobar que la cuenta del proceso puede localizar un `openssl.exe` confiable en su PATH. La instalación de paquetes Python no aporta ese ejecutable.

## Configuración local

Definir las variables en el entorno del proceso o en `backend/.env` con acceso restringido. Los comandos Django y Waitress deben compartir la misma configuración. No almacenar secretos en el repositorio ni en los argumentos de procesos.

| Variable | Valor o criterio |
| --- | --- |
| APP_ENV | production |
| DJANGO_DEBUG | false |
| DJANGO_SECRET_KEY | Valor único y privado de esta instalación |
| DJANGO_ALLOWED_HOSTS | Nombres o direcciones permitidos separados por comas. Incluir 127.0.0.1 para la prueba local |
| DB_ENGINE | django.db.backends.mysql |
| DB_HOST, DB_PORT | Servidor MariaDB y puerto de la instalación |
| DB_NAME, DB_USER, DB_PASSWORD | Base exclusiva, usuario de aplicación y su contraseña |
| DJANGO_PRIVATE_ROOT | Ruta absoluta de documentos privados, por ejemplo D:/Urbanistica/Documentos |
| DJANGO_LEGACY_MEDIA_ROOT | Opcional. Raíz de históricos, por ejemplo D:/Urbanistica/Historicos |
| ERP_SYSTEM_REPORT_PATH | Ruta absoluta al archivo, por ejemplo D:/Urbanistica/Informe/installation.json |

Preparar las carpetas fuera del directorio público. Conceder a la cuenta del backend permisos NTFS de modificación sobre los documentos privados y de lectura sobre los históricos y el informe. Proteger también las carpetas contra sustituciones no autorizadas. No publicar estas rutas con un servidor de archivos, un alias HTTP ni enlaces desde directorios públicos. El backend rechaza las raíces de documentos configuradas que coincidan, contengan o estén dentro de `DJANGO_STATIC_ROOT`.

Los documentos de empresa, acuerdos y pagos de negocio y comprobantes financieros usan `company-documents/`. Los inmuebles y comprobantes de sus pagos usan `property-documents/`. Ambas carpetas dependen exclusivamente de `DJANGO_PRIVATE_ROOT`.

`DJANGO_LEGACY_MEDIA_ROOT` configura `MEDIA_ROOT` para `default_storage` en cualquier sistema operativo. Si se omite o está vacía, se mantiene el valor predeterminado de Django, que resuelve las claves relativas desde el directorio de trabajo. Si los históricos ya están bajo la raíz privada, indicar explícitamente esa misma ruta en las dos variables. Para empresas y negocios se intenta primero la copia privada y, si falta, la misma clave relativa en el almacenamiento histórico. La configuración no mueve, copia ni borra documentos.

Los almacenamientos de documentos rechazan la generación de URL públicas. La descarga se realiza mediante las vistas autenticadas con sus controles de acceso. La ruta del informe se configura aparte con `ERP_SYSTEM_REPORT_PATH`.

## Migraciones e inicialización

```text
.venv\Scripts\python.exe manage.py check --database default
.venv\Scripts\python.exe manage.py migrate --plan
.venv\Scripts\python.exe manage.py migrate --noinput
.venv\Scripts\python.exe manage.py migrate --check
.venv\Scripts\python.exe manage.py installation_status
```

La migración inicial genera el UUID permanente. Tras migrar, `installation_status` devuelve una línea JSON sin datos de la cuenta ni credenciales.

| Campo | Significado |
| --- | --- |
| installation_id | UUID que identifica la instalación |
| name | Nombre de instalación o null |
| roles | Indicadores individuales para administrador, capturista y consulta |
| has_active_admin | Existe un administrador global activo sin privilegios staff ni superuser y con contraseña no vacía ni deshabilitada por Django |
| initialized | Hay nombre de instalación, los tres roles y al menos un administrador que cumple el criterio anterior |

Si ya está inicializada, omitir la creación. Ante una inicialización parcial revisar el estado antes de continuar. Para la primera cuenta, sustituir los datos de ejemplo y usar una terminal interactiva.

```text
.venv\Scripts\python.exe manage.py initialize_installation --installation-name "Nombre de instalación" --first-name "Nombre" --last-name "Apellidos" --username "usuario" --email "usuario@example.org"
.venv\Scripts\python.exe manage.py installation_status
```

La contraseña se solicita dos veces sin eco y se valida con Django al crear la cuenta. Para el futuro instalador, añadir `--password-stdin`, escribir exactamente una línea UTF-8 sin BOM en una tubería privada y cerrar la entrada. El terminador LF o CRLF es obligatorio, seguido inmediatamente del fin de archivo. Hasta el cierre, el proceso espera para comprobar que no hay más datos. Se rechazan las entradas truncadas, los bytes inválidos, las líneas adicionales, los retornos de carro internos, los caracteres NUL, las contraseñas en blanco y las de más de 4096 caracteres. Nunca transmitir la contraseña mediante argumentos, archivos, variables de entorno, historial o registros.

La inicialización conserva el UUID y registra en auditoría la asignación del nombre. Los cambios son transaccionales. No crea empresas ni datos de demostración.

| Estado previo | Resultado de initialize_installation |
| --- | --- |
| Sin usuarios | Crea los roles faltantes y el primer administrador activo sin privilegios Django. Respeta el nombre existente si coincide. |
| Administrador válido e identidad coincidente | Completa solo el nombre y los roles que falten. Conserva la cuenta y su contraseña. |
| Instalación completa e identidad coincidente | Reintento sin duplicados ni cambios de contraseña. |
| Usuarios existentes sin administrador válido, identidad distinta o nombre de instalación en conflicto | Error sin cambios. No reactiva usuarios ni eleva privilegios. |

La identidad incluye usuario, correo, nombre y apellidos. Para reintentar con un administrador existente, omitir `--password-stdin` y no se solicitará contraseña. Si se incluye la opción se verifica el formato de la entrada, incluso al reintentar, sin cambiar la contraseña almacenada. Revisar el código de salida y confirmar el estado final mediante `installation_status`.

## Informe y prueba WSGI

El archivo de informe debe corresponder al UUID de `installation_status`. Publicarlo en UTF-8 mediante reemplazo atómico según el [contrato del informe](API-V2.md#informe-público-del-instalador-windows-y-mantenimiento). Si falta, es inválido o pertenece a otra instalación, los datos del anfitrión quedan pendientes. El backend conserva el UUID y el nombre locales.

```text
.venv\Scripts\waitress-serve.exe --listen=127.0.0.1:8000 config.wsgi:application
```

Esta comprobación HTTP es local. Verificar con una sesión de administrador que `GET /api/system-settings/` devuelve el mismo UUID y que las cuentas sin permiso reciben 403. Reiniciar el proceso y confirmar que el nombre y el UUID persisten. La publicación de la interfaz, la terminación HTTPS y el registro como servicio quedan fuera de esta fase.

## Validación antes de distribución

Ejecutar con directorios temporales, base independiente y permisos de creación de la base de pruebas Django. Para la suite completa usar APP_ENV=development en el entorno de pruebas, ya que las pruebas demo necesitan generar datos temporales. El perfil de producción bloquea esa operación.

```text
.venv\Scripts\python.exe manage.py check
.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.venv\Scripts\python.exe manage.py test
```

En Windows real comprobar además la carga de `MySQLdb`, la conexión a MariaDB, la entrada oculta y por tubería con caracteres acentuados, los permisos NTFS efectivos y el acceso a los certificados con OpenSSL. La resolución de wheels y las pruebas WSGI en Linux no sustituyen esta verificación.
