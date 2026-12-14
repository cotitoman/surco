import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Button, Field, T } from '../src/ui/kit';
import { brand } from '../src/ui/theme';

export default function Escanear() {
  const [permission, ask] = useCameraPermissions();
  const [manual, setManual] = useState('');
  const done = useRef(false);
  const use = (code: string) => {
    const digits = code.replace(/\D/g, '');
    if (done.current || digits.length < 8) return;
    done.current = true;
    router.dismissTo({ pathname: '/catalogo', params: { barcode: digits } });
  };
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, backgroundColor: brand.ink, justifyContent: 'center', alignItems: 'center' }}>
        {permission?.granted ? (
          <>
            <CameraView style={{ position: 'absolute', inset: 0 }} barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }} onBarcodeScanned={e => use(e.data)} />
            <View style={{ width: '78%', height: 130, borderWidth: 3, borderColor: brand.yellow, borderRadius: 12 }} />
          </>
        ) : (
          <View style={{ padding: 28, gap: 16 }}>
            <T color={brand.white} style={{ textAlign: 'center' }}>Con la cámara puedes leer el código de la contraportada y encontrar la edición exacta.</T>
            {permission && !permission.canAskAgain && Platform.OS === 'web' ? <T color={brand.white} style={{ textAlign: 'center' }}>El navegador tiene bloqueada la cámara. Permítela en Ajustes, o escribe el código aquí abajo.</T>
              : permission ? <Button kind="yellow" label="Usar la cámara" onPress={() => void (permission.canAskAgain ? ask() : Linking.openSettings())} /> : null}
          </View>
        )}
      </View>
      <View style={{ padding: 20, paddingBottom: 36, gap: 12 }}>
        <Field label="O escribe el código" keyboardType="number-pad" value={manual} onChangeText={setManual} placeholder="13 dígitos" hint="Los discos anteriores a los años 80 no suelen traer código: búscalos por título o número de catálogo." />
        <Button label="Buscar" disabled={manual.replace(/\D/g, '').length < 8} onPress={() => use(manual)} />
      </View>
    </View>
  );
}
