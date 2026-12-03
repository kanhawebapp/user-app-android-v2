import {graphqlRequest} from '../../graphql.client';
import {
  CreateHealingEnquiryInput,
  CreateHealingEnquiryResponse,
  HealingEnquiry,
} from './healingEnquiry.types';

const CREATE_HEALING_ENQUIRY = `
mutation CreateHealingEnquiry($input: CreateHealingEnquiryInput!) {
  createHealingEnquiry(input: $input) {
    id
    name
    phone
    tag
    createdAt
    __typename
  }
}
`;

export const createHealingEnquiry = async (
  input: CreateHealingEnquiryInput,
): Promise<HealingEnquiry> => {
  try {
    const response = await graphqlRequest<CreateHealingEnquiryResponse>(
      'CreateHealingEnquiry',
      CREATE_HEALING_ENQUIRY,
      {input},
    );

    if (!response?.createHealingEnquiry?.id) {
      throw new Error('Enquiry was created without a valid id.');
    }

    return response.createHealingEnquiry;
  } catch (error: any) {
    console.log(
      'CREATE HEALING ENQUIRY ERROR:',
      JSON.stringify(error?.response?.data || error?.message || error, null, 2),
    );
    throw error;
  }
};
