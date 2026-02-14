import { UserInputError } from 'apollo-server-express';
import bcrypt from 'bcrypt';

import { isValidEmail, isStrongPassword } from '../../helpers/validations.js';

const BCRYPT_SALT_ROUNDS = 10;

/**
 * All resolvers related to auth
 * @typedef {Object}
 */
export default {
	Query: {},
	Mutation: {
		/**
     * It allows to users to register as long as the limit of allowed users has not been reached
     */
		registerUser: async (parent, args, context) => {
			const {
				email,
				password,
				fname,
				lname,
				mobile,
				displayName,
				userType,
				doctor_id,
				clinicname,
				country,
				landmark,
				state,
				city,
				zipcode,
			} = args;
			if (
				!email ||
        !password ||
        !fname ||
        !lname ||
        !mobile ||
        !displayName ||
        !userType ||
        !doctor_id ||
		!clinicname ||
        !country ||
		!landmark ||
        !state ||
        !city ||
        !zipcode
			) {
				throw new UserInputError('Data provided is not valid');
			}

			if (!isValidEmail(email)) {
				throw new UserInputError('The email is not valid');
			}

			if (!isStrongPassword(password)) {
				throw new UserInputError('The password is not secure enough');
			}
	
			const existingUser = await context.di.db.query(
				'SELECT * FROM public.users WHERE email = $1',
				[email],
			);
	
			if (existingUser.rows.length > 0) {
				throw new UserInputError('User Already Exists');
			}
			const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

			await context.di.db.query('BEGIN');

			try {
				const userResult = await context.di.db.query(
					`INSERT INTO public.users (
		fname,
		lname,
		display_name,
		email,
		mobile,
		password,
		usertype,
		status,
		doctor_id_legacy,
		verify_status,
		clienttype,
		created_at
	)
	VALUES (
		$1,
		$2,
		$3,
		$4,
		$5,
		$6,
		'doctor',
		'active',
		$7,
		'unverified',
		NULL,
		NOW()
	)  RETURNING userid, email, usertype, status`,
					[fname, lname, displayName, email, mobile, hashedPassword, doctor_id]
				);
				const user = userResult.rows[0];

				await context.di.db.query(
					`INSERT INTO addresses (
					user_id,
					address_type,
					is_default_billing,
					first_name,
					last_name,
					address_line1,
					address_line2,
					landmark,
					city_text,
					state_text,
					country_text,
					pincode,
					phone,
					email,
					created_at
				)
				 VALUES (
				 $1,
				 'billing',
				 true,
				 $2,
				 $3,
				'add1',
				'add2',
				 $4,
				 $5,
				 $6,
				 $7,
				 $8,
				 $9,
				 $10,
				 NOW()
				
				 )`, [user.userid, fname, lname, landmark, city, state, country, zipcode, mobile, email]);

				await context.di.db.query(
					`INSERT INTO public.doctor_profiles (
					user_id,
					doctor_id,
					clinic_name
				 )
				 VALUES (
				 $1,
				 $2,
				 $3

				 )`, [user.userid, doctor_id, clinicname]);

				await context.di.db.query('COMMIT');

				return {
					token: context.di.jwt.createAuthToken(
						user.email
					),
				};
				
			} catch (error) {
				await context.di.db.query('ROLLBACK');
				throw error;
			}
		},
		/**
     * It allows users to authenticate. Users with property isActive with value false are not allowed to authenticate. When an user authenticates the value of lastLogin will be updated
     */
		authUser: async (parent, { email, password }, context) => {
			if (!email || !password) {
				throw new UserInputError('Invalid credentials');
			}

			const result = await context.di.db.query(
				'SELECT * FROM users WHERE email=$1 AND is_active=true',
				[email],
			);

			const user = result.rows[0];

			if (!user) {
				throw new UserInputError('User not found or login not allowed');
			}

			const isCorrectPassword = await bcrypt.compare(password, user.password);

			if (!isCorrectPassword) {
				throw new UserInputError('Invalid credentials');
			}

			await context.di.db.query(
				'UPDATE users SET last_login=$1 WHERE email=$2',
				[new Date().toISOString(), email],
			);

			return {
				token: context.di.jwt.createAuthToken(
					user.email,
					user.isAdmin,
					user.isActive,
					user.uuid,
				),
			};
		},
		/**
     * It allows to user to delete their account permanently (this action does not delete the records associated with the user, it only deletes their user account)
     */
		deleteMyUserAccount: async (parent, args, context) => {
			context.di.authValidation.ensureThatUserIsLogged(context);

			const user = await context.di.authValidation.getUser(context);

			return context.di.model.Users.deleteOne({ uuid: user.uuid });
		},
	},
};
