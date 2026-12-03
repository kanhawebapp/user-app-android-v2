import {useCallback, useRef, useState} from 'react';

import {createHealingEnquiry} from './healingEnquiry.api';
import {
  CreateHealingEnquiryInput,
  HealingEnquiry,
} from './healingEnquiry.types';

export const useCreateHealingEnquiry = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [enquiry, setEnquiry] = useState<HealingEnquiry | null>(null);
  const inFlightRef = useRef(false);

  const submitEnquiry = useCallback(
    async (
      input: CreateHealingEnquiryInput,
    ): Promise<HealingEnquiry | null> => {
      if (inFlightRef.current) {
        return null;
      }

      inFlightRef.current = true;
      setLoading(true);
      setError(null);

      try {
        const response = await createHealingEnquiry(input);
        setEnquiry(response);
        return response;
      } catch (err: unknown) {
        console.log('CREATE HEALING ENQUIRY HOOK ERROR:', err);
        setError(err);
        throw err;
      } finally {
        inFlightRef.current = false;
        setLoading(false);
      }
    },
    [],
  );

  const resetEnquiry = useCallback(() => {
    setEnquiry(null);
    setError(null);
  }, []);

  return {
    enquiry,
    loading,
    error,
    submitEnquiry,
    resetEnquiry,
  };
};
