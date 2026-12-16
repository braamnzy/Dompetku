import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Repository } from '../db/repository';

export class BackupService {
  static async exportBackupToJSON(): Promise<void> {
    const backupObject = await Repository.exportAllData();
    const jsonString = JSON.stringify(backupObject, null, 2);

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const fileName = `dompetku_backup_${timestamp}.json`;

    const file = new File(Paths.cache, fileName);
    file.write(jsonString);

    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      throw new Error('Fitur berbagi file tidak tersedia di perangkat ini.');
    }

    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Simpan atau Kirim Backup Dompetku',
      UTI: 'public.json',
    });
  }

  static async importBackupFromJSON(): Promise<boolean> {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', '*/*'],
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return false;
    }

    const pickedFile = new File(result.assets[0].uri);
    const content = await pickedFile.text();

    let parsed: any;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error('File yang dipilih rusak atau bukan format JSON yang valid.');
    }

    await Repository.importAllData(parsed);
    return true;
  }
}