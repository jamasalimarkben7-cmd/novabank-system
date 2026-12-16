-- =============================================
-- ITE 152.1 - Bank System
-- T-SQL Schema for Microsoft SQL Server
-- Database: ite1521_bank
-- =============================================

IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = N'ite1521_bank')
BEGIN
    CREATE DATABASE [ite1521_bank];
END
GO

USE [ite1521_bank];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- -----------------------------------------------------
-- Table: Users
-- -----------------------------------------------------
IF OBJECT_ID(N'dbo.Users', N'U') IS NOT NULL
    DROP TABLE [dbo].[Users];
GO

CREATE TABLE [dbo].[Users] (
    [user_id]         INT            IDENTITY(1,1) NOT NULL,
    [full_name]       NVARCHAR(255)  NOT NULL,
    [email]           NVARCHAR(255)  NOT NULL,
    [password_hash]   NVARCHAR(500)  NOT NULL,
    [kyc_status]      NVARCHAR(50)   NOT NULL CONSTRAINT [DF_Users_kyc_status] DEFAULT ('UNVERIFIED'),
    [didit_session_id] NVARCHAR(255)  NULL,
    [created_at]      DATETIME2      NOT NULL CONSTRAINT [DF_Users_created_at] DEFAULT (SYSDATETIME()),
    CONSTRAINT [PK_Users] PRIMARY KEY CLUSTERED ([user_id] ASC),
    CONSTRAINT [UQ_Users_email] UNIQUE ([email]),
    CONSTRAINT [CHK_Users_kyc_status] CHECK ([kyc_status] IN ('UNVERIFIED','PENDING','VERIFIED','REJECTED'))
);
GO

-- -----------------------------------------------------
-- Table: Accounts
-- -----------------------------------------------------
IF OBJECT_ID(N'dbo.Accounts', N'U') IS NOT NULL
    DROP TABLE [dbo].[Accounts];
GO

CREATE TABLE [dbo].[Accounts] (
    [account_id]   INT            IDENTITY(1,1) NOT NULL,
    [user_id]      INT            NOT NULL,
    [account_number] NVARCHAR(20) NOT NULL,
    [account_type] NVARCHAR(50)   NOT NULL CONSTRAINT [DF_Accounts_account_type] DEFAULT ('Savings'),
    [balance]      DECIMAL(18,2)  NOT NULL CONSTRAINT [DF_Accounts_balance] DEFAULT (0.00),
    [currency]     NVARCHAR(10)   NOT NULL CONSTRAINT [DF_Accounts_currency] DEFAULT ('PHP'),
    [status]       NVARCHAR(50)   NOT NULL CONSTRAINT [DF_Accounts_status] DEFAULT ('ACTIVE'),
    [created_at]   DATETIME2      NOT NULL CONSTRAINT [DF_Accounts_created_at] DEFAULT (SYSDATETIME()),
    CONSTRAINT [PK_Accounts] PRIMARY KEY CLUSTERED ([account_id] ASC),
    CONSTRAINT [UQ_Accounts_account_number] UNIQUE ([account_number]),
    CONSTRAINT [FK_Accounts_user_id] FOREIGN KEY ([user_id]) REFERENCES [dbo].[Users]([user_id]),
    CONSTRAINT [CHK_Accounts_status] CHECK ([status] IN ('ACTIVE','FROZEN','CLOSED')),
    CONSTRAINT [CHK_Accounts_balance] CHECK ([balance] >= 0)
);
GO

-- -----------------------------------------------------
-- Table: Transactions
-- -----------------------------------------------------
IF OBJECT_ID(N'dbo.Transactions', N'U') IS NOT NULL
    DROP TABLE [dbo].[Transactions];
GO

CREATE TABLE [dbo].[Transactions] (
    [transaction_id] INT            IDENTITY(1,1) NOT NULL,
    [reference_no]   NVARCHAR(50)   NOT NULL,
    [from_account_id] INT           NULL,
    [to_account_id]   INT           NULL,
    [txn_type]       NVARCHAR(50)   NOT NULL,
    [amount]         DECIMAL(18,2)  NOT NULL,
    [payment_gateway] NVARCHAR(50)  NULL,
    [gateway_ref]    NVARCHAR(255)  NULL,
    [status]         NVARCHAR(50)   NOT NULL CONSTRAINT [DF_Transactions_status] DEFAULT ('COMPLETED'),
    [description]    NVARCHAR(500)  NULL,
    [created_at]     DATETIME2      NOT NULL CONSTRAINT [DF_Transactions_created_at] DEFAULT (SYSDATETIME()),
    CONSTRAINT [PK_Transactions] PRIMARY KEY CLUSTERED ([transaction_id] ASC),
    CONSTRAINT [UQ_Transactions_reference_no] UNIQUE ([reference_no]),
    CONSTRAINT [FK_Transactions_from_account] FOREIGN KEY ([from_account_id]) REFERENCES [dbo].[Accounts]([account_id]),
    CONSTRAINT [FK_Transactions_to_account] FOREIGN KEY ([to_account_id]) REFERENCES [dbo].[Accounts]([account_id]),
    CONSTRAINT [CHK_Transactions_txn_type] CHECK ([txn_type] IN ('DEPOSIT','WITHDRAWAL','TRANSFER','PAYMENT','REFUND')),
    CONSTRAINT [CHK_Transactions_status] CHECK ([status] IN ('PENDING','COMPLETED','FAILED','REVERSED'))
);
GO

-- =============================================
-- Stored Procedures
-- =============================================

-- -----------------------------------------------------
-- sp_RegisterUserWithAccount
-- Creates a user + default Savings account with a unique 10-digit account number.
-- -----------------------------------------------------
IF OBJECT_ID(N'dbo.sp_RegisterUserWithAccount', N'P') IS NOT NULL
    DROP PROCEDURE [dbo].[sp_RegisterUserWithAccount];
GO

CREATE PROCEDURE [dbo].[sp_RegisterUserWithAccount]
    @full_name     NVARCHAR(255),
    @email         NVARCHAR(255),
    @password_hash NVARCHAR(500)
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @user_id     INT;
    DECLARE @account_id  INT;
    DECLARE @account_number NVARCHAR(20);
    DECLARE @tries       INT = 0;

    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO [dbo].[Users] ([full_name], [email], [password_hash])
        VALUES (@full_name, @email, @password_hash);

        SET @user_id = SCOPE_IDENTITY();

        -- Generate a unique 10-digit account number (retry on collision)
        WHILE @tries < 5
        BEGIN
            SET @account_number = RIGHT('0000000000' + CAST(ABS(CHECKSUM(NEWID())) % 10000000000 AS NVARCHAR(10)), 10);
            IF NOT EXISTS (SELECT 1 FROM [dbo].[Accounts] WHERE [account_number] = @account_number)
                BREAK;
            SET @tries = @tries + 1;
        END

        IF @tries >= 5
            THROW 50001, 'Unable to generate a unique account number after 5 attempts.', 1;

        INSERT INTO [dbo].[Accounts] ([user_id], [account_number], [account_type])
        VALUES (@user_id, @account_number, 'Savings');

        SET @account_id = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        SELECT
            @user_id      AS user_id,
            @account_id   AS account_id,
            @account_number AS account_number,
            'Savings'     AS account_type,
            0.00          AS balance,
            'PHP'         AS currency;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- -----------------------------------------------------
-- sp_UpdateKycStatus
-- Updates kyc_status ('PENDING', 'VERIFIED', 'REJECTED') and didit_session_id.
-- -----------------------------------------------------
IF OBJECT_ID(N'dbo.sp_UpdateKycStatus', N'P') IS NOT NULL
    DROP PROCEDURE [dbo].[sp_UpdateKycStatus];
GO

CREATE PROCEDURE [dbo].[sp_UpdateKycStatus]
    @user_id         INT,
    @kyc_status      NVARCHAR(50),
    @didit_session_id NVARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF @kyc_status NOT IN ('PENDING','VERIFIED','REJECTED')
            THROW 50010, 'Invalid kyc_status. Must be PENDING, VERIFIED, or REJECTED.', 1;

        UPDATE [dbo].[Users]
        SET [kyc_status] = @kyc_status,
            [didit_session_id] = ISNULL(@didit_session_id, [didit_session_id])
        WHERE [user_id] = @user_id;

        IF @@ROWCOUNT = 0
            THROW 50011, 'User not found.', 1;

        COMMIT TRANSACTION;

        SELECT [user_id], [full_name], [email], [kyc_status], [didit_session_id]
        FROM [dbo].[Users]
        WHERE [user_id] = @user_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- -----------------------------------------------------
-- sp_ProcessOnlineDeposit
-- Credits balance and logs a DEPOSIT record (idempotent via gateway_ref).
-- -----------------------------------------------------
IF OBJECT_ID(N'dbo.sp_ProcessOnlineDeposit', N'P') IS NOT NULL
    DROP PROCEDURE [dbo].[sp_ProcessOnlineDeposit];
GO

CREATE PROCEDURE [dbo].[sp_ProcessOnlineDeposit]
    @to_account_id     INT,
    @amount            DECIMAL(18,2),
    @payment_gateway   NVARCHAR(50) = NULL,
    @gateway_ref       NVARCHAR(255),
    @description       NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @existing INT;
    DECLARE @txn_id   INT;
    DECLARE @ref_no   NVARCHAR(50);

    BEGIN TRY
        -- Idempotency: return the original record if this gateway_ref was already processed
        SELECT @existing = COUNT(*)
        FROM [dbo].[Transactions]
        WHERE [gateway_ref] = @gateway_ref;

        IF @existing > 0
        BEGIN
            SELECT [transaction_id], [reference_no], [to_account_id], [amount], [status], [created_at]
            FROM [dbo].[Transactions]
            WHERE [gateway_ref] = @gateway_ref;
            RETURN;
        END

        SET @ref_no = 'DEP' + RIGHT('0000000000' + CAST(ABS(CHECKSUM(NEWID())) % 10000000000 AS NVARCHAR(10)), 10);

        BEGIN TRANSACTION;

        UPDATE [dbo].[Accounts]
        SET [balance] = [balance] + @amount
        WHERE [account_id] = @to_account_id;

        IF @@ROWCOUNT = 0
            THROW 50020, 'Target account not found.', 1;

        INSERT INTO [dbo].[Transactions]
            ([reference_no], [to_account_id], [txn_type], [amount], [payment_gateway], [gateway_ref], [status], [description])
        VALUES
            (@ref_no, @to_account_id, 'DEPOSIT', @amount, @payment_gateway, @gateway_ref, 'COMPLETED', @description);

        SET @txn_id = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        SELECT
            @txn_id        AS transaction_id,
            @ref_no        AS reference_no,
            @to_account_id AS to_account_id,
            @amount        AS amount,
            @payment_gateway AS payment_gateway,
            @gateway_ref   AS gateway_ref,
            'COMPLETED'    AS status,
            @description   AS description;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- -----------------------------------------------------
-- sp_TransferFunds
-- Verifies sender is VERIFIED (KYC), checks sufficient balance,
-- debits sender, credits receiver, logs a TRANSFER record atomically.
-- -----------------------------------------------------
IF OBJECT_ID(N'dbo.sp_TransferFunds', N'P') IS NOT NULL
    DROP PROCEDURE [dbo].[sp_TransferFunds];
GO

CREATE PROCEDURE [dbo].[sp_TransferFunds]
    @from_account_id INT,
    @to_account_id   INT,
    @amount          DECIMAL(18,2),
    @description     NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @sender_user_id    INT;
    DECLARE @receiver_user_id  INT;
    DECLARE @kyc_status        NVARCHAR(50);
    DECLARE @balance           DECIMAL(18,2);
    DECLARE @txn_id            INT;
    DECLARE @ref_no            NVARCHAR(50);

    BEGIN TRY
        IF @amount <= 0
            THROW 50030, 'Transfer amount must be greater than zero.', 1;

        BEGIN TRANSACTION;

        -- Lock sender and receiver accounts for the duration of the transaction
        SELECT @sender_user_id = [user_id]
        FROM [dbo].[Accounts] WITH (UPDLOCK, ROWLOCK)
        WHERE [account_id] = @from_account_id;

        SELECT @receiver_user_id = [user_id]
        FROM [dbo].[Accounts] WITH (UPDLOCK, ROWLOCK)
        WHERE [account_id] = @to_account_id;

        IF @sender_user_id IS NULL
            THROW 50031, 'Sender account not found.', 1;
        IF @receiver_user_id IS NULL
            THROW 50032, 'Receiver account not found.', 1;

        -- KYC check: sender must be VERIFIED
        SELECT @kyc_status = [kyc_status]
        FROM [dbo].[Users] WITH (UPDLOCK, ROWLOCK)
        WHERE [user_id] = @sender_user_id;

        IF @kyc_status <> 'VERIFIED'
            THROW 50033, 'Sender KYC is not VERIFIED. Transfer rejected.', 1;

        -- Sufficient balance check
        SELECT @balance = [balance]
        FROM [dbo].[Accounts]
        WHERE [account_id] = @from_account_id;

        IF @balance < @amount
            THROW 50034, 'Insufficient balance.', 1;

        -- Debit sender, credit receiver
        UPDATE [dbo].[Accounts]
        SET [balance] = [balance] - @amount
        WHERE [account_id] = @from_account_id;

        UPDATE [dbo].[Accounts]
        SET [balance] = [balance] + @amount
        WHERE [account_id] = @to_account_id;

        SET @ref_no = 'TRF' + RIGHT('0000000000' + CAST(ABS(CHECKSUM(NEWID())) % 10000000000 AS NVARCHAR(10)), 10);

        INSERT INTO [dbo].[Transactions]
            ([reference_no], [from_account_id], [to_account_id], [txn_type], [amount], [status], [description])
        VALUES
            (@ref_no, @from_account_id, @to_account_id, 'TRANSFER', @amount, 'COMPLETED', @description);

        SET @txn_id = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        SELECT
            @txn_id            AS transaction_id,
            @ref_no            AS reference_no,
            @from_account_id   AS from_account_id,
            @to_account_id     AS to_account_id,
            @amount            AS amount,
            'COMPLETED'        AS status,
            @description       AS description;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

PRINT 'Schema ite1521_bank initialized: Users, Accounts, Transactions tables and stored procedures created.';
GO
