import Share from 'react-native-share';
import {Platform} from 'react-native';
import BlobUtil from 'react-native-blob-util';

export class ExpiredReportLink extends Error {}

export async function saveReport(
  bookingId: string,
  name: string,
  url: string,
  progress: (percent: number) => void,
) {
  const {fs} = BlobUtil;
  const safe = (value: string) =>
    value.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 80);
  const filename = `${safe(name || 'Kundali_Report')}_${safe(bookingId)}.pdf`;
  const temp = `${fs.dirs.CacheDir}/${filename}`;
  try {
    const response = await BlobUtil.config({path: temp, timeout: 60000})
      .fetch('GET', url)
      .progress({interval: 250}, (received, total) => {
        if (total > 0)
          progress(Math.min(100, Math.floor((received * 100) / total)));
      });
    const {status} = response.info();
    if (status === 403 || status === 401) throw new ExpiredReportLink();
    if (status !== 200 || Number((await fs.stat(temp)).size) < 5) {
      throw new Error('Download incomplete');
    }
    await fs.slice(temp, temp + '.header', 0, 5);
    if ((await fs.readFile(temp + '.header', 'utf8')) !== '%PDF-') {
      throw new Error('Invalid PDF');
    }
    if (Platform.OS === 'android') {
      const uri = await BlobUtil.MediaCollection.copyToMediaStore(
        {name: filename, parentFolder: '', mimeType: 'application/pdf'},
        'Download',
        temp,
      );
      if (!uri) throw new Error('Could not save PDF');
    } else {
      await Share.open({url: 'file://' + temp, saveToFiles: true});
    }
  } finally {
    await fs.unlink(temp + '.header').catch(() => {});
    await fs.unlink(temp).catch(() => {});
  }
}
