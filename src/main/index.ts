import { app } from 'electron'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Zmienną ustawia plik instalacyjny. Instalator ma osobny folder danych, żeby nie ruszać ustawień programu.
if (process.env.PORTABLE_EXECUTABLE_FILE || process.argv.includes('--uninstall')) {
  app.setPath('userData', join(tmpdir(), 'argodock-setup'))
  void import('./setup')
} else {
  void import('./app')
}
