import { Buffer } from 'buffer';
import 'react-native-get-random-values';
global.Buffer = Buffer;

import { useState } from 'react';
import {
    Alert,
    Button,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text, TextInput,
    View,
} from 'react-native';

import { mnemonicToPrivateKey, mnemonicValidate } from '@ton/crypto';

export default function App() {
    const [mnemo, setMnemo] = useState('');
    const [pubHex, setPubHex] = useState('');
    const [secHex, setSecHex] = useState('');

    const onGenerate = async () => {
        try {
            const words = mnemo.trim().split(/\s+/).filter(Boolean);
            if (words.length === 0) return Alert.alert('Mnemonic required', 'Paste a 12/24 word phrase.');
            const ok = await mnemonicValidate(words);
            if (!ok) return Alert.alert('Invalid mnemonic', 'The phrase did not pass TON wordlist validation.');

            const { publicKey, secretKey } = await mnemonicToPrivateKey(words);
            setPubHex(Buffer.from(publicKey).toString('hex'));
            setSecHex(Buffer.from(secretKey).toString('hex'));
        } catch (err) {
            Alert.alert('Error', String(err?.message ?? err));
        }
    };

    return (
        <SafeAreaView style={s.page}>
            <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
                <Text style={s.h1}>TON keypair from mnemonic</Text>

                <TextInput
                    style={s.input}
                    placeholder="Enter 24 words (space-separated)"
                    autoCapitalize="none"
                    autoCorrect={false}
                    multiline
                    value={mnemo}
                    onChangeText={setMnemo}
                />

                <Button title="Generate" onPress={onGenerate} />

                {!!pubHex && (
                    <View style={s.card}>
                        <Text selectable style={s.label}>Public (hex)</Text>
                        <Text selectable style={s.code}>{pubHex}</Text>
                        <Text selectable style={[s.label, { marginTop: 12 }]}>Secret (hex)</Text>
                        <Text selectable style={s.code}>{secHex}</Text>
                    </View>
                )}

                <Text style={s.note}>
                    ⚠️ Use test mnemonics only. Do not paste a real wallet seed into a development app.
                </Text>
            </ScrollView>
        </SafeAreaView>
    );
}

const s = StyleSheet.create({
    page: { flex: 1, backgroundColor: '#fff' },
    wrap: { padding: 16, gap: 12 },
    h1: { fontSize: 20, fontWeight: '600' },
    input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, minHeight: 120, textAlignVertical: 'top' },
    card: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, backgroundColor: '#fafafa' },
    label: { fontWeight: '600' },
    code: { fontFamily: 'monospace' },
    note: { marginTop: 16, color: '#666' },
});