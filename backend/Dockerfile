FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY LegajoMinero.Api/LegajoMinero.Api.csproj LegajoMinero.Api/
RUN dotnet restore LegajoMinero.Api/LegajoMinero.Api.csproj
COPY LegajoMinero.Api/ LegajoMinero.Api/
RUN dotnet publish LegajoMinero.Api/LegajoMinero.Api.csproj -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
# pg_dump 16 (Ubuntu 24.04 trae PostgreSQL 16) para los backups reales; si faltara, BackupService usa el fallback JSON
RUN apt-get update \
 && apt-get install -y --no-install-recommends postgresql-client-16 \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "LegajoMinero.Api.dll"]
