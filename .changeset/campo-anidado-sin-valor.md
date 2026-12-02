---
"@asteby/metacore-runtime-react": patch
---

fix(runtime-react): un campo anidado (`fiscal_data.mx_clave_prod_serv`) cuyo contenedor jsonb viene en el registro (`{}` o `null`) ya no se trata como «no legible»: se edita sin el aviso «No tienes permiso para ver este campo». La columna realmente oculta por permiso (clave de primer nivel ausente) conserva el aviso y no pisa el valor guardado.
