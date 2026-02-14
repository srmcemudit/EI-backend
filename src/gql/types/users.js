import { gql } from 'apollo-server-express';

export default /* GraphQL */ gql`
  type User {
    userid: Int
    fname: String
    lname: String
    display_name: String
    email: String
    mobile: String
    usertype: String
    status: String
    created_at: String
  }

  type Query {
    """
    Get list of all users registered on database
    """
    listAllUsers: [User]
  }
`;
