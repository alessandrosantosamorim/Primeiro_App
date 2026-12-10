import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, TouchableOpacity, View, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from './AuthContext';
import { C } from './theme';
import { Screen, Card } from './UI';
import { addAssessment, readAssessments } from './assessmentData';
import { SKINFOLDS, PERIMETERS, calculateAssessment } from './calculosAvaliacao';

const empty = () => ({
  weight: '', height: '', age: '', sex: '',
  ...Object.fromEntries([...SKINFOLDS, ...PERIMETERS].map(([key]) => [key, ''])),
});
const Field = ({ label, value, onChangeText, suffix, keyboardType = 'decimal-pad' }) => (
  <View style={{ flex: 1, minWidth: '44%', marginBottom: 12 }}>
    <Text style={{ color: C.muted, fontSize: 12, marginBottom: 6 }}>{label}{suffix ? ' (' + suffix + ')' : ''}</Text>
    <TextInput value={value} onChangeText={onChangeText} keyboardType={keyboardType}
      placeholder="0,0" placeholderTextColor={C.muted}
      style={{ backgroundColor: C.surface2, borderWidth: 1, borderColor: C.line, borderRadius: 11, paddingHorizontal: 12, height: 48, color: C.white }} />
  </View>
);
const Section = ({ title, children }) => <Card style={{ marginBottom: 14 }}>
  <Text style={{ color: C.yellow, fontSize: 15, fontWeight: '900', marginBottom: 14 }}>{title}</Text>
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>{children}</View>
</Card>;
const parse = value => Number(String(value || '').replace(',', '.')) || 0;

export default function AvaliacaoFisicaScreen() {
  const { user } = useAuth();
  const [values, setValues] = useState(empty);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const result = useMemo(() => calculateAssessment(Object.fromEntries(Object.entries(values).map(([k,v]) => [k, parse(v)]))), [values]);

  const load = useCallback(async () => {
    if (!user?.uid) return;
    try { setHistory(await readAssessments(user.uid)); }
    catch (e) { Alert.alert('Erro', 'Não foi possível carregar suas avaliações.'); }
    finally { setLoading(false); }
  }, [user?.uid]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const change = (key, value) => setValues(old => ({ ...old, [key]: value }));
  const save = async () => {
    if (!values.weight || !values.height || !values.age || !values.sex) {
      Alert.alert('Dados incompletos', 'Informe peso, altura, idade e sexo.');
      return;
    }
    const missing = SKINFOLDS.filter(([key]) => !values[key]);
    if (missing.length) {
      Alert.alert('Dobras incompletas', 'Preencha as nove dobras cutâneas. Se não tiver uma medida, faça a avaliação antes de salvar.');
      return;
    }
    setBusy(true);
    try {
      await addAssessment(user.uid, {
        weight: parse(values.weight), height: parse(values.height), age: parse(values.age), sex: values.sex,
        skinfolds: Object.fromEntries(SKINFOLDS.map(([key]) => [key, parse(values[key])])),
        perimeters: Object.fromEntries(PERIMETERS.map(([key]) => [key, parse(values[key])])),
        sumFolds: result.sumFolds, bmi: result.bmi,
        evaluatedAt: new Date().toISOString(),
      });
      setValues(empty());
      await load();
      Alert.alert('Avaliação salva', 'Sua avaliação foi registrada na sua conta.');
    } catch (e) { Alert.alert('Erro', e.message || 'Não foi possível salvar.'); }
    finally { setBusy(false); }
  };

  const generatePDF = async item => {
    try {
      const Print = require('expo-print');
      const Sharing = require('expo-sharing');
      const date = item.evaluatedAt ? new Date(item.evaluatedAt).toLocaleDateString('pt-BR') : '—';
      const foldRows = SKINFOLDS.map(([key,label]) => '<tr><td>'+label+'</td><td>'+((item.skinfolds || {})[key] ?? '—')+' mm</td></tr>').join('');
      const perimeterRows = PERIMETERS.map(([key,label]) => '<tr><td>'+label+'</td><td>'+((item.perimeters || {})[key] ?? '—')+' cm</td></tr>').join('');
      const html = '<html><head><meta charset="utf-8"><style>body{font-family:Arial;padding:28px;color:#202329}h1{color:#222}h2{background:#202329;color:#ffe21a;padding:10px;font-size:16px}table{width:100%;border-collapse:collapse;margin-bottom:18px}td,th{border:1px solid #bbb;padding:8px;text-align:left} .meta{display:flex;gap:20px}</style></head><body><h1>FITPRO — Avaliação física</h1><p>Aluno: '+(user.displayName || user.email || 'Usuário')+'</p><p>Data: '+date+'</p><h2>Dados gerais</h2><p>Peso: '+item.weight+' kg | Altura: '+item.height+' cm | Idade: '+item.age+' | Sexo: '+item.sex+'</p><p>IMC: '+(item.bmi ? item.bmi.toFixed(1) : '—')+' | Soma das 9 dobras: '+item.sumFolds+' mm</p><h2>Dobras cutâneas</h2><table>'+foldRows+'</table><h2>Perímetros corporais</h2><table>'+perimeterRows+'</table><p style="font-size:11px;color:#666">Relatório de medidas informadas pelo usuário. O IMC é um indicador geral e não representa, isoladamente, percentual de gordura corporal.</p></body></html>';
      const file = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: 'Compartilhar avaliação FitPro' });
      else Alert.alert('PDF criado', file.uri);
    } catch (e) { Alert.alert('Erro no PDF', 'Verifique se expo-print e expo-sharing estão instalados.'); }
  };

  return <Screen>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 35 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 12 }}>
        <Text style={{ color: C.white, fontSize: 26, fontWeight: '900' }}>Minha avaliação</Text>
      </View>
      <Text style={{ color: C.muted, marginBottom: 18, lineHeight: 20 }}>Preencha suas medidas para registrar e acompanhar sua evolução.</Text>
      <Section title="DADOS PESSOAIS">
        <Field label="Peso" suffix="kg" value={values.weight} onChangeText={v=>change('weight',v)} />
        <Field label="Altura" suffix="cm" value={values.height} onChangeText={v=>change('height',v)} />
        <Field label="Idade" suffix="anos" value={values.age} onChangeText={v=>change('age',v)} />
        <View style={{ flex: 1, minWidth: '44%', marginBottom: 12 }}>
          <Text style={{ color: C.muted, fontSize: 12, marginBottom: 6 }}>Sexo</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {['Masculino','Feminino'].map(s=><TouchableOpacity key={s} onPress={()=>change('sex',s)} style={{ flex: 1, padding: 10, borderRadius: 10, backgroundColor: values.sex===s ? C.yellow : C.surface2 }}>
              <Text style={{ color: values.sex===s ? C.bg : C.white, textAlign: 'center', fontSize: 11, fontWeight: '800' }}>{s==='Masculino'?'Masc.':'Fem.'}</Text>
            </TouchableOpacity>)}
          </View>
        </View>
      </Section>
      <Section title="DOBRAS CUTÂNEAS (mm) — 9 MEDIDAS">
        {SKINFOLDS.map(([key,label])=><Field key={key} label={label} suffix="mm" value={values[key]} onChangeText={v=>change(key,v)} />)}
        <View style={{ width: '100%', borderTopWidth: 1, borderColor: C.line, paddingTop: 12, marginTop: 4 }}>
          <Text style={{ color: C.white, fontWeight: '800' }}>Soma das nove dobras: <Text style={{ color: C.yellow }}>{result.sumFolds.toFixed(1)} mm</Text></Text>
        </View>
      </Section>
      <Section title="PERÍMETROS CORPORAIS (cm)">
        {PERIMETERS.map(([key,label])=><Field key={key} label={label} suffix="cm" value={values[key]} onChangeText={v=>change(key,v)} />)}
      </Section>
      <Card style={{ marginBottom: 14 }}>
        <Text style={{ color: C.yellow, fontWeight: '900', marginBottom: 8 }}>RESULTADOS</Text>
        <Text style={{ color: C.white, fontSize: 17, fontWeight: '800' }}>IMC: {result.bmi ? result.bmi.toFixed(1) : '—'}</Text>
        <Text style={{ color: C.muted, fontSize: 12, marginTop: 6 }}>A soma das dobras é apresentada como medida de acompanhamento. Não estimamos percentual de gordura com uma equação não validada para estas nove dobras.</Text>
      </Card>
      <TouchableOpacity onPress={save} disabled={busy} style={{ backgroundColor: C.yellow, padding: 17, borderRadius: 14, alignItems: 'center', marginBottom: 25, opacity: busy ? .6 : 1 }}>
        {busy ? <ActivityIndicator color={C.bg}/> : <Text style={{ color: C.bg, fontWeight: '900' }}>SALVAR AVALIAÇÃO</Text>}
      </TouchableOpacity>
      <Text style={{ color: C.white, fontSize: 20, fontWeight: '900', marginBottom: 12 }}>Meu histórico</Text>
      {loading ? <ActivityIndicator color={C.yellow}/> : history.length === 0 ? <Text style={{ color: C.muted, marginBottom: 20 }}>Você ainda não possui avaliações salvas.</Text> : history.map(item=><Card key={item.id} style={{ marginBottom: 10 }}>
        <Text style={{ color: C.white, fontWeight: '800' }}>{item.evaluatedAt ? new Date(item.evaluatedAt).toLocaleDateString('pt-BR') : 'Avaliação'}</Text>
        <Text style={{ color: C.muted, marginTop: 5 }}>Peso: {item.weight} kg • IMC: {item.bmi ? Number(item.bmi).toFixed(1) : '—'} • Dobras: {item.sumFolds} mm</Text>
        <TouchableOpacity onPress={()=>generatePDF(item)} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
          <Ionicons name="document-text-outline" color={C.yellow} size={19}/><Text style={{ color: C.yellow, fontWeight: '800', marginLeft: 7 }}>Gerar PDF</Text>
        </TouchableOpacity>
      </Card>)}
    </ScrollView>
  </Screen>;
}
