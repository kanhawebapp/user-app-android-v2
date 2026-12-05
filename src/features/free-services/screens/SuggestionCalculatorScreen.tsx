import React from 'react';
import {useNavigation, useRoute} from '@react-navigation/native';

import SuggestionCalculatorView from '../components/SuggestionCalculatorView';
import {
  getSuggestionCalculatorTitle,
  isSuggestionCalculatorKind,
  type SuggestionCalculatorKind,
} from '../utils/suggestionCalculator';

type SuggestionCalculatorRouteParams = {
  result: any;
  calculatorKind?: SuggestionCalculatorKind;
  serviceTitle?: string;
};

const SuggestionCalculatorScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const {result, calculatorKind, serviceTitle} =
    (route.params as SuggestionCalculatorRouteParams) || {};

  const kind: SuggestionCalculatorKind = isSuggestionCalculatorKind(
    calculatorKind,
  )
    ? calculatorKind
    : 'gem';

  return (
    <SuggestionCalculatorView
      result={result}
      calculatorKind={kind}
      serviceTitle={serviceTitle || getSuggestionCalculatorTitle(kind)}
      onBack={() => navigation.goBack()}
    />
  );
};

export default SuggestionCalculatorScreen;
